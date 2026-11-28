"use server";

import { revalidatePath } from "next/cache";
import type { EvidenceType } from "@prisma/client";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { prisma } from "@/lib/prisma";
import {
  CLAIM_VERIFICATION_OUTCOMES,
  CLAIM_VERIFICATION_TYPES,
  canMarkReadyForSpecialist,
  getClaimVerificationReviewCode,
  getRequiredEvidenceType,
  isClaimVerificationClaimStatusAllowed,
  type ClaimVerificationOutcome,
  type ClaimVerificationType,
} from "@/lib/domain/claim-verification";

type ActionResult = { ok: boolean; message: string; status?: string };

const schema = z.object({
  claimId: z.string().trim().min(1).max(64),
  type: z.enum(CLAIM_VERIFICATION_TYPES),
  outcome: z.enum(CLAIM_VERIFICATION_OUTCOMES),
}).strict();

async function getAnalyst() {
  const { data: session } = await auth.getSession();
  if (!session?.user) return { user: null, message: "Entre na sua conta para continuar." };

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) {
    return { user: null, message: "Confirme seu e-mail antes de acessar a revisão." };
  }

  const user = await ensureAppUser(session.user);
  if (user.role !== "ANALYST") {
    return { user: null, message: "Esta área é exclusiva para analistas autorizados." };
  }

  return { user, message: "" };
}

export async function recordClaimVerificationPrecheckAction(input: {
  claimId: string;
  type: ClaimVerificationType;
  outcome: ClaimVerificationOutcome;
}): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Dados da pré-análise inválidos." };

  const { user, message } = await getAnalyst();
  if (!user) return { ok: false, message };

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRawUnsafe<Array<{
        id: string;
        caseId: string;
        status: string;
        caseStatus: string;
      }>>(
        'SELECT bc.id AS "id", bc."caseId" AS "caseId", bc.status::text AS "status", sc.status AS "caseStatus" ' +
        'FROM "BeneficiaryClaim" bc ' +
        'INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId" ' +
        'WHERE bc.id = $1 FOR UPDATE OF bc, sc',
        parsed.data.claimId,
      );

      const claim = rows[0];
      if (!claim || claim.caseStatus === "CLOSED" || claim.status === "CLOSED") {
        return { kind: "NOT_FOUND" as const };
      }
      if (!isClaimVerificationClaimStatusAllowed(claim.status)) {
        return { kind: "CONFLICT" as const };
      }

      const openChallenges = await tx.challenge.count({
        where: { claimId: claim.id, status: "OPEN" },
      });
      if (openChallenges > 0) return { kind: "CONFLICT" as const };

      const requiredEvidenceType = getRequiredEvidenceType(parsed.data.type);
      const acceptedEvidence = await tx.evidence.findMany({
        where: {
          claimId: claim.id,
          type: requiredEvidenceType as EvidenceType,
          status: "VERIFIED",
          scanStatus: "CLEAN",
          storageProvider: "VERCEL_BLOB",
        },
        orderBy: { createdAt: "asc" },
        select: { id: true, type: true },
      });
      const evidenceIds = acceptedEvidence.map((item) => item.id);
      const pendingEvidenceCount = await tx.evidence.count({
        where: {
          claimId: claim.id,
          type: requiredEvidenceType as EvidenceType,
          status: { in: ["QUARANTINED", "PENDING_REVIEW"] },
        },
      });

      if (parsed.data.outcome === "READY_FOR_SPECIALIST" && pendingEvidenceCount > 0) {
        return { kind: "PENDING_EVIDENCE" as const };
      }
      if (
        parsed.data.outcome === "READY_FOR_SPECIALIST" &&
        !canMarkReadyForSpecialist(parsed.data.type, acceptedEvidence.map((item) => item.type))
      ) {
        return { kind: "MISSING_EVIDENCE" as const };
      }
      if (parsed.data.outcome === "READY_FOR_SPECIALIST" && evidenceIds.length === 0) {
        return { kind: "MISSING_EVIDENCE" as const };
      }

      const existing = await tx.claimVerification.findUnique({
        where: {
          claimId_type: {
            claimId: claim.id,
            type: parsed.data.type,
          },
        },
        select: { id: true, status: true, evidenceIds: true },
      });

      const sameEvidence = existing?.evidenceIds.length === evidenceIds.length &&
        existing.evidenceIds.every((id, index) => id === evidenceIds[index]);
      if (existing?.status === parsed.data.outcome && sameEvidence) {
        return { kind: "UNCHANGED" as const, status: existing.status };
      }

      const reviewCode = getClaimVerificationReviewCode(parsed.data.type, parsed.data.outcome);
      const now = new Date();
      const verification = await tx.claimVerification.upsert({
        where: {
          claimId_type: {
            claimId: claim.id,
            type: parsed.data.type,
          },
        },
        create: {
          claimId: claim.id,
          type: parsed.data.type,
          status: parsed.data.outcome,
          reviewCode,
          reviewedByUserId: user.id,
          evidenceIds,
          reviewedAt: now,
        },
        update: {
          status: parsed.data.outcome,
          reviewCode,
          reviewedByUserId: user.id,
          evidenceIds,
          reviewedAt: now,
        },
        select: { id: true },
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: claim.caseId,
        action: "CLAIM_DOCUMENT_PRECHECK_RECORDED",
        previousState: existing?.status ?? "NOT_STARTED",
        newState: parsed.data.outcome,
        ruleVersion: "LEGADO-CLAIM-PRECHECK-1",
        payload: {
          claimId: claim.id,
          verificationId: verification.id,
          verificationType: parsed.data.type,
          reviewCode,
          acceptedEvidenceIds: evidenceIds,
          acceptedEvidenceCount: evidenceIds.length,
          effect: "DOCUMENT_PACKAGE_PRECHECK_ONLY",
        },
      });

      return { kind: "OK" as const, status: parsed.data.outcome };
    });

    if (result.kind === "NOT_FOUND") {
      return { ok: false, message: "Reivindicação ou processo não localizado." };
    }
    if (result.kind === "CONFLICT") {
      return { ok: false, message: "Esta reivindicação não está disponível para pré-análise ou possui contestação aberta." };
    }
    if (result.kind === "PENDING_EVIDENCE") {
      return { ok: false, message: "Há documentos desta categoria ainda em quarentena ou revisão. Aguarde a varredura e a análise documental antes de marcar o pacote como pronto." };
    }
    if (result.kind === "MISSING_EVIDENCE") {
      return { ok: false, message: "Para marcar o pacote como pronto, é necessário ao menos um documento do tipo correspondente, com scan limpo e revisão documental aceita." };
    }
    if (result.kind === "UNCHANGED") {
      return { ok: true, status: result.status, message: "Esta pré-análise já está registrada e não houve alteração." };
    }

    revalidatePath("/review/verification");
    revalidatePath("/review");
    revalidatePath("/beneficiary");
    return {
      ok: true,
      status: result.status,
      message: parsed.data.outcome === "READY_FOR_SPECIALIST"
        ? "Pacote documental pré-analisado e organizado para avaliação especializada. Isso não verifica identidade civil, parentesco, representação legal ou direito sucessório."
        : parsed.data.outcome === "NEEDS_DOCUMENTS"
          ? "Documentação adicional necessária. O beneficiário poderá apresentar novos arquivos pelo portal, quando o armazenamento estiver habilitado."
          : "Pendência identificada. O caso permanece bloqueado para avaliação especializada; nenhuma identidade ou relação foi confirmada.",
    };
  } catch {
    return { ok: false, message: "Não foi possível registrar a pré-análise. Tente novamente." };
  }
}
