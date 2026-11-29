"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { EvidenceScanStatus, EvidenceStatus } from "@/lib/domain/evidence-lifecycle";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import {
  EVIDENCE_REVIEW_CODES,
  isEvidenceReviewCodeAllowed,
  type EvidenceReviewOutcome,
  type EvidenceReviewCode,
} from "@/lib/domain/evidence-upload";
import { canReviewEvidence, transitionEvidence } from "@/lib/domain/evidence-lifecycle";
import { prisma } from "@/lib/prisma";

type ActionResult = { ok: boolean; message: string; status?: string };

const schema = z.object({
  evidenceId: z.string().trim().min(1).max(64),
  outcome: z.enum(["APPROVE", "REJECT"]),
  reviewCode: z.enum(EVIDENCE_REVIEW_CODES),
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

export async function reviewEvidenceAction(input: {
  evidenceId: string;
  outcome: EvidenceReviewOutcome;
  reviewCode: EvidenceReviewCode;
}): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Dados da revisão inválidos." };

  if (!isEvidenceReviewCodeAllowed(parsed.data.outcome, parsed.data.reviewCode)) {
    return { ok: false, message: "O código de revisão não corresponde ao resultado selecionado." };
  }

  const { user, message } = await getAnalyst();
  if (!user) return { ok: false, message };

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRawUnsafe<Array<{
        id: string;
        claimId: string;
        caseId: string;
        type: string;
        status: string;
        scanStatus: string;
        claimStatus: string;
        caseStatus: string;
      }>>(
        'SELECT e.id AS "id", e."claimId" AS "claimId", bc."caseId" AS "caseId", ' +
        'e.type::text AS "type", e.status::text AS "status", e."scanStatus"::text AS "scanStatus", ' +
        'bc.status::text AS "claimStatus", sc.status AS "caseStatus" ' +
        'FROM "Evidence" e ' +
        'INNER JOIN "BeneficiaryClaim" bc ON bc.id = e."claimId" ' +
        'INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId" ' +
        'WHERE e.id = $1 ' +
        'FOR UPDATE OF e, bc, sc',
        parsed.data.evidenceId,
      );

      const evidence = rows[0];
      if (!evidence || evidence.claimStatus === "CLOSED" || evidence.caseStatus === "CLOSED") {
        return { kind: "NOT_FOUND" as const };
      }

      if (!canReviewEvidence(
        user.role,
        evidence.status as EvidenceStatus,
        evidence.scanStatus as EvidenceScanStatus,
      )) {
        return { kind: "CONFLICT" as const };
      }

      const event = parsed.data.outcome === "APPROVE"
        ? "HUMAN_REVIEW_APPROVED"
        : "HUMAN_REVIEW_REJECTED";
      const next = transitionEvidence(
        {
          status: evidence.status as EvidenceStatus,
          scanStatus: evidence.scanStatus as EvidenceScanStatus,
        },
        event,
        "ANALYST",
      );

      const now = new Date();
      await tx.evidence.update({
        where: { id: evidence.id },
        data: {
          status: next.status,
          reviewedByUserId: user.id,
          reviewedAt: now,
          reviewCode: parsed.data.reviewCode,
          verified: false,
          verifiedAt: null,
        },
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: evidence.caseId,
        action: parsed.data.outcome === "APPROVE"
          ? "EVIDENCE_HUMAN_REVIEW_APPROVED"
          : "EVIDENCE_HUMAN_REVIEW_REJECTED",
        previousState: "PENDING_REVIEW",
        newState: next.status,
        ruleVersion: "LEGADO-EVIDENCE-REVIEW-1",
        payload: {
          evidenceId: evidence.id,
          claimId: evidence.claimId,
          evidenceType: evidence.type,
          reviewCode: parsed.data.reviewCode,
          scanStatus: evidence.scanStatus,
          nextStage: parsed.data.outcome === "APPROVE"
            ? "IDENTITY_AND_RELATIONSHIP_REVIEW"
            : "DOCUMENT_RESUBMISSION",
        },
      });

      return { kind: "OK" as const, status: next.status };
    });

    if (result.kind === "NOT_FOUND") {
      return { ok: false, message: "Documento ou processo não localizado." };
    }
    if (result.kind === "CONFLICT") {
      return { ok: false, message: "O documento não está mais disponível para revisão ou ainda não passou por uma varredura limpa." };
    }

    revalidatePath("/review/evidence");
    revalidatePath("/review");
    revalidatePath("/beneficiary");
    return {
      ok: true,
      status: result.status,
      message: parsed.data.outcome === "APPROVE"
        ? "Documento aceito para a próxima etapa de verificação. Isso não confirma identidade, parentesco ou direito sucessório."
        : "Documento rejeitado. A pessoa deverá apresentar nova documentação pelo canal oficial.",
    };
  } catch {
    return { ok: false, message: "Não foi possível registrar a revisão. Tente novamente." };
  }
}
