import { createHash } from "node:crypto";
import { del, get, issueSignedToken } from "@vercel/blob";
import {
  handleUploadPresigned,
  type HandleUploadPresignedBody,
} from "@vercel/blob/client";
import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { appendAuditEvent } from "@/lib/audit/append-event";
import {
  detectEvidenceMimeType,
  EVIDENCE_CONTENT_TYPES,
  EVIDENCE_UPLOAD_TYPES,
  isEvidenceUploadClaimStatusAllowed,
  isEvidenceUploadPathname,
  MAX_EVIDENCE_SIZE_BYTES,
  MAX_EVIDENCE_PER_CLAIM,
  type EvidenceContentType,
} from "@/lib/domain/evidence-upload";
import { isPrivateEvidenceStorageConfigured } from "@/lib/storage/vercel-blob";
import { getClaimVerificationTypeForEvidence } from "@/lib/domain/claim-verification";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const clientPayloadSchema = z.object({
  claimId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  evidenceType: z.enum(EVIDENCE_UPLOAD_TYPES),
  contentType: z.enum(EVIDENCE_CONTENT_TYPES),
}).strict();

const callbackPayloadSchema = clientPayloadSchema.extend({
  userId: z.string().min(1).max(128),
  pathname: z.string().min(1).max(256),
}).strict();

type CallbackPayload = z.infer<typeof callbackPayloadSchema>;

class EvidenceUploadError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
    this.name = "EvidenceUploadError";
  }
}

type AuthorizedClaim = {
  id: string;
  caseId: string;
  status: string;
  caseStatus: string;
};

async function findAuthorizedClaim(
  tx: Prisma.TransactionClient,
  userId: string,
  claimId: string,
): Promise<AuthorizedClaim | null> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  if (!user?.email) return null;

  const rows = await tx.$queryRawUnsafe<AuthorizedClaim[]>(
    'SELECT bc.id AS "id", bc."caseId" AS "caseId", bc.status::text AS "status", sc.status AS "caseStatus" ' +
    'FROM "BeneficiaryClaim" bc ' +
    'INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId" ' +
    'INNER JOIN "Beneficiary" b ON b.id = bc."beneficiaryId" ' +
    'INNER JOIN "BeneficiaryAllocation" ba ON ba."beneficiaryId" = b.id AND ba."designationVersionId" = sc."designationVersionId" ' +
    'INNER JOIN "BeneficiaryAccountLink" bal ON bal."beneficiaryId" = b.id AND bal."userId" = $2 ' +
    'WHERE bc.id = $1 ' +
    "AND bal.status::text IN ('EMAIL_CONFIRMED', 'IDENTITY_PENDING', 'IDENTITY_VERIFIED') " +
    "AND LOWER(COALESCE(NULLIF(ba.instructions #>> '{identitySnapshot,email}', ''), b.email)) = $3 " +
    'FOR UPDATE OF bc, sc, bal, ba, b',
    claimId,
    userId,
    user.email.trim().toLowerCase(),
  );

  const claim = rows[0];
  if (!claim || claim.caseStatus === "CLOSED") return null;
  if (!isEvidenceUploadClaimStatusAllowed(claim.status)) return null;
  return claim;
}

function parseJson(value: string | null | undefined): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

async function deletePrivateBlob(pathname: string): Promise<void> {
  try {
    await del(pathname);
  } catch {
    // An orphaned object remains private and is not referenced by the database.
  }
}

async function inspectPrivateBlob(
  pathname: string,
  expectedContentType: EvidenceContentType,
): Promise<{ sha256: string; sizeBytes: number }> {
  const result = await get(pathname, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200 || !result.stream) {
    throw new Error("Private evidence object is not readable yet.");
  }

  if (result.blob.contentType !== expectedContentType) {
    throw new EvidenceUploadError("O tipo real do arquivo não corresponde ao tipo declarado.", 400);
  }
  if (result.blob.size !== null && result.blob.size > MAX_EVIDENCE_SIZE_BYTES) {
    throw new EvidenceUploadError("O arquivo excede o limite permitido.", 400);
  }

  const reader = result.stream.getReader();
  const hash = createHash("sha256");
  let sizeBytes = 0;
  let header = Buffer.alloc(0);

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      sizeBytes += value.byteLength;
      if (sizeBytes > MAX_EVIDENCE_SIZE_BYTES) {
        await reader.cancel();
        throw new EvidenceUploadError("O arquivo excede o limite permitido.", 400);
      }

      hash.update(value);
      if (header.length < 8) {
        const remaining = 8 - header.length;
        header = Buffer.concat([header, Buffer.from(value).subarray(0, remaining)]);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const detectedContentType = detectEvidenceMimeType(header);
  if (!detectedContentType || detectedContentType !== expectedContentType || sizeBytes === 0) {
    throw new EvidenceUploadError("O conteúdo do arquivo não corresponde a um PDF, JPEG ou PNG válido.", 400);
  }

  return {
    sha256: hash.digest("hex"),
    sizeBytes,
  };
}

async function onUploadCompleted(input: {
  blob: { pathname: string; contentType: string };
  tokenPayload?: string | null;
}): Promise<void> {
  const parsed = callbackPayloadSchema.safeParse(parseJson(input.tokenPayload));
  if (!parsed.success) {
    await deletePrivateBlob(input.blob.pathname);
    throw new EvidenceUploadError("O contexto de autorização do envio é inválido.", 400);
  }

  const payload: CallbackPayload = parsed.data;
  if (
    input.blob.pathname !== payload.pathname ||
    input.blob.contentType !== payload.contentType ||
    !isEvidenceUploadPathname(payload.pathname, payload.claimId, payload.contentType)
  ) {
    await deletePrivateBlob(input.blob.pathname);
    throw new EvidenceUploadError("O arquivo recebido não corresponde à autorização de envio.", 400);
  }

  const existing = await prisma.evidence.findUnique({
    where: { storageRef: payload.pathname },
    select: { uploadedByUserId: true },
  });
  if (existing) {
    if (existing.uploadedByUserId === payload.userId) return;
    throw new EvidenceUploadError("O objeto já está associado a outro envio.", 409);
  }

  let inspected: { sha256: string; sizeBytes: number };
  try {
    inspected = await inspectPrivateBlob(payload.pathname, payload.contentType);
  } catch (error) {
    if (error instanceof EvidenceUploadError) {
      await deletePrivateBlob(payload.pathname);
    }
    throw error;
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const duplicate = await tx.evidence.findUnique({
        where: { storageRef: payload.pathname },
        select: { uploadedByUserId: true },
      });
      if (duplicate) {
        return duplicate.uploadedByUserId === payload.userId
          ? { kind: "DUPLICATE" as const }
          : { kind: "CONFLICT" as const };
      }

      const claim = await findAuthorizedClaim(tx, payload.userId, payload.claimId);
      if (!claim) return { kind: "UNAUTHORIZED" as const };

      const evidenceCount = await tx.evidence.count({ where: { claimId: claim.id } });
      if (evidenceCount >= MAX_EVIDENCE_PER_CLAIM) return { kind: "LIMIT_REACHED" as const };

      const evidence = await tx.evidence.create({
        data: {
          claimId: claim.id,
          type: payload.evidenceType,
          storageRef: payload.pathname,
          storageProvider: "VERCEL_BLOB",
          sha256: inspected.sha256,
          contentType: payload.contentType,
          sizeBytes: inspected.sizeBytes,
          status: "QUARANTINED",
          scanStatus: "PENDING",
          uploadedByUserId: payload.userId,
        },
        select: { id: true },
      });

      await appendAuditEvent(tx, {
        actorId: payload.userId,
        caseId: claim.caseId,
        action: "EVIDENCE_UPLOADED",
        previousState: null,
        newState: "QUARANTINED",
        ruleVersion: "LEGADO-EVIDENCE-1",
        payload: {
          evidenceId: evidence.id,
          claimId: claim.id,
          evidenceType: payload.evidenceType,
          contentType: payload.contentType,
          sizeBytes: inspected.sizeBytes,
        },
      });

      const verificationType = getClaimVerificationTypeForEvidence(payload.evidenceType);
      if (verificationType) {
        const existingCheck = await tx.claimVerification.findUnique({
          where: {
            claimId_type: {
              claimId: claim.id,
              type: verificationType,
            },
          },
          select: {
            id: true,
            status: true,
            evidenceIds: true,
            reviewedAt: true,
          },
        });

        if (
          existingCheck &&
          (
            existingCheck.status !== "NOT_STARTED" ||
            existingCheck.evidenceIds.length > 0 ||
            existingCheck.reviewedAt !== null
          )
        ) {
          await tx.claimVerification.update({
            where: { id: existingCheck.id },
            data: {
              status: "NOT_STARTED",
              reviewCode: null,
              reviewedByUserId: null,
              evidenceIds: [],
              reviewedAt: null,
            },
          });

          await appendAuditEvent(tx, {
            actorId: payload.userId,
            caseId: claim.caseId,
            action: "CLAIM_DOCUMENT_PRECHECK_RESET_BY_NEW_EVIDENCE",
            previousState: existingCheck.status,
            newState: "NOT_STARTED",
            ruleVersion: "LEGADO-CLAIM-PRECHECK-1",
            payload: {
              claimId: claim.id,
              verificationId: existingCheck.id,
              verificationType,
              newEvidenceId: evidence.id,
              effect: "PREVIOUS_PRECHECK_INVALIDATED",
            },
          });
        }
      }

      return { kind: "CREATED" as const };
    });

    if (result.kind === "UNAUTHORIZED") {
      await deletePrivateBlob(payload.pathname);
      throw new EvidenceUploadError("A associação da conta não está mais autorizada para este processo.", 403);
    }
    if (result.kind === "CONFLICT") {
      await deletePrivateBlob(payload.pathname);
      throw new EvidenceUploadError("O objeto já está associado a outro envio.", 409);
    }
    if (result.kind === "LIMIT_REACHED") {
      await deletePrivateBlob(payload.pathname);
      throw new EvidenceUploadError("Este processo atingiu o limite de 10 documentos. Solicite orientação pelo canal oficial.", 409);
    }
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const duplicate = await prisma.evidence.findUnique({
        where: { storageRef: payload.pathname },
        select: { uploadedByUserId: true },
      }).catch(() => null);
      if (duplicate?.uploadedByUserId === payload.userId) return;
    }
    throw error;
  }
}

export async function POST(request: Request) {
  if (!isPrivateEvidenceStorageConfigured(request)) {
    return NextResponse.json(
      { error: "Armazenamento privado de evidências não configurado." },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null) as HandleUploadPresignedBody | null;
  if (!body || typeof body !== "object" || !("type" in body)) {
    return NextResponse.json({ error: "Solicitação de upload inválida." }, { status: 400 });
  }

  if (body.type === "blob.generate-presigned-url") {
    const origin = request.headers.get("origin");
    let requestOrigin = "";
    try {
      requestOrigin = new URL(request.url).origin;
    } catch {
      return NextResponse.json({ error: "Origem inválida." }, { status: 400 });
    }
    if (!origin || origin !== requestOrigin) {
      return NextResponse.json({ error: "Origem não autorizada." }, { status: 403 });
    }
  }

  try {
    const response = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        const { data: session } = await auth.getSession();
        if (!session?.user) {
          throw new EvidenceUploadError("Entre na sua conta para enviar documentos.", 401);
        }

        const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
        if (sessionUser.emailVerified !== true) {
          throw new EvidenceUploadError("Confirme seu e-mail antes de enviar documentos.", 403);
        }

        const user = await ensureAppUser(session.user);
        const clientData = clientPayloadSchema.safeParse(parseJson(clientPayload));
        if (!clientData.success) {
          throw new EvidenceUploadError("Os dados do envio são inválidos.", 400);
        }

        const payload = clientData.data;
        if (!isEvidenceUploadPathname(pathname, payload.claimId, payload.contentType)) {
          throw new EvidenceUploadError("O destino do arquivo não é permitido.", 400);
        }

        const claim = await prisma.$transaction((tx) =>
          findAuthorizedClaim(tx, user.id, payload.claimId),
        );
        if (!claim) {
          throw new EvidenceUploadError("Esta conta não possui um vínculo ativo para enviar documentos neste processo.", 403);
        }
        const evidenceCount = await prisma.evidence.count({ where: { claimId: payload.claimId } });
        if (evidenceCount >= MAX_EVIDENCE_PER_CLAIM) {
          throw new EvidenceUploadError("Este processo atingiu o limite de 10 documentos.", 409);
        }

        const validUntil = Date.now() + 5 * 60 * 1000;
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          allowedContentTypes: [payload.contentType],
          maximumSizeInBytes: MAX_EVIDENCE_SIZE_BYTES,
          validUntil,
        });

        return {
          token,
          urlOptions: {
            allowedContentTypes: [payload.contentType],
            maximumSizeInBytes: MAX_EVIDENCE_SIZE_BYTES,
            validUntil,
            addRandomSuffix: false,
            allowOverwrite: false,
            cacheControlMaxAge: 60,
            tokenPayload: JSON.stringify({
              userId: user.id,
              claimId: payload.claimId,
              evidenceType: payload.evidenceType,
              contentType: payload.contentType,
              pathname,
            }),
          },
        };
      },
      onUploadCompleted,
    });

    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof EvidenceUploadError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }

    if (body.type === "blob.upload-completed") {
      return NextResponse.json(
        { error: "Não foi possível registrar o envio; a confirmação será tentada novamente." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      { error: "Não foi possível autorizar o upload. Verifique a configuração do armazenamento privado." },
      { status: 503 },
    );
  }
}
