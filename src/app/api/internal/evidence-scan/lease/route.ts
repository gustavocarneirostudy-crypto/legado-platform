import { randomUUID } from "node:crypto";
import { issueSignedToken, presignUrl } from "@vercel/blob";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyEvidenceScannerSignature } from "@/lib/security/evidence-scanner-signature";
import { MAX_EVIDENCE_SCAN_ATTEMPTS } from "@/lib/domain/evidence-upload";
import { isPrivateEvidenceStorageConfigured } from "@/lib/storage/vercel-blob";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1024;
const LEASE_DURATION_MS = 5 * 60 * 1000;
const URL_DURATION_MS = 2 * 60 * 1000;

const requestSchema = z.object({}).strict();

async function readBodyWithLimit(request: Request): Promise<string | null> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && Number(declaredLength) > MAX_BODY_BYTES) return null;

  const reader = request.body?.getReader();
  if (!reader) return "";

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks.map((chunk) => Buffer.from(chunk))).toString("utf8");
}

export async function POST(request: Request) {
  const secret = process.env.EVIDENCE_SCANNER_WEBHOOK_SECRET;
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    return NextResponse.json({ error: "Scanner de evidências não configurado." }, { status: 503 });
  }

  if (!isPrivateEvidenceStorageConfigured(request)) {
    return NextResponse.json({ error: "Armazenamento privado não configurado." }, { status: 503 });
  }

  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    return NextResponse.json({ error: "Content-Type inválido." }, { status: 415 });
  }

  const rawBody = await readBodyWithLimit(request);
  if (rawBody === null) {
    return NextResponse.json({ error: "Payload excede o limite permitido." }, { status: 413 });
  }

  if (!verifyEvidenceScannerSignature({
    rawBody,
    timestamp: request.headers.get("x-legado-timestamp"),
    signature: request.headers.get("x-legado-signature"),
    secret,
  })) {
    return NextResponse.json({ error: "Assinatura inválida ou expirada." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  if (!requestSchema.safeParse(body).success) {
    return NextResponse.json({ error: "Solicitação de varredura inválida." }, { status: 400 });
  }

  const now = new Date();
  const leaseId = randomUUID();
  const leaseUntil = new Date(now.getTime() + LEASE_DURATION_MS);

  try {
    const lease = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRawUnsafe<Array<{
        id: string;
        storageRef: string;
        sha256: string;
        contentType: string;
        sizeBytes: number;
        scanAttempts: number;
      }>>(
        'SELECT id, "storageRef" AS "storageRef", sha256, "contentType" AS "contentType", ' +
        '"sizeBytes" AS "sizeBytes", "scanAttempts" AS "scanAttempts" ' +
        'FROM "Evidence" ' +
        'WHERE status::text = $1 ' +
        'AND "scanStatus"::text IN ($2, $3) ' +
        'AND ("scanLeaseUntil" IS NULL OR "scanLeaseUntil" < $4) ' +
        'AND "scanAttempts" < $5 ' +
        'AND "storageProvider"::text = $6 ' +
        'AND "contentType" IS NOT NULL AND "sizeBytes" IS NOT NULL ' +
        'ORDER BY "createdAt" ASC LIMIT 1 FOR UPDATE SKIP LOCKED',
        "QUARANTINED",
        "PENDING",
        "ERROR",
        now,
        MAX_EVIDENCE_SCAN_ATTEMPTS,
        "VERCEL_BLOB",
      );

      const candidate = rows[0];
      if (!candidate) return null;

      await tx.evidence.update({
        where: { id: candidate.id },
        data: {
          scanLeaseId: leaseId,
          scanLeaseUntil: leaseUntil,
          scanAttempts: { increment: 1 },
        },
      });

      return {
        ...candidate,
        leaseId,
        leaseUntil,
        scanAttempts: candidate.scanAttempts + 1,
      };
    });

    if (!lease) {
      return NextResponse.json(
        { available: false },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const urlValidUntil = Date.now() + URL_DURATION_MS;
    const signedToken = await issueSignedToken({
      pathname: lease.storageRef,
      operations: ["get"],
      validUntil: urlValidUntil,
    });
    const signedUrl = await presignUrl(signedToken, {
      operation: "get",
      pathname: lease.storageRef,
      access: "private",
      validUntil: urlValidUntil,
      useCache: false,
    });

    return NextResponse.json({
      available: true,
      evidenceId: lease.id,
      leaseId: lease.leaseId,
      fileUrl: signedUrl.presignedUrl,
      urlExpiresAt: new Date(urlValidUntil).toISOString(),
      leaseExpiresAt: lease.leaseUntil.toISOString(),
      sha256: lease.sha256,
      contentType: lease.contentType,
      sizeBytes: lease.sizeBytes,
      attempt: lease.scanAttempts,
    }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    await prisma.evidence.updateMany({
      where: { scanLeaseId: leaseId },
      data: {
        scanLeaseId: null,
        scanLeaseUntil: null,
        scanAttempts: { decrement: 1 },
      },
    }).catch(() => undefined);

    return NextResponse.json(
      { error: "Não foi possível reservar uma evidência para varredura." },
      { status: 503 },
    );
  }
}
