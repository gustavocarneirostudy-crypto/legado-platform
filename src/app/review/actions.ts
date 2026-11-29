"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { transitionClaim, type ClaimState } from "@/lib/domain/state-machine";
import { canCompleteHumanReview, canStartHumanReview } from "@/lib/domain/human-review";

type ActionResult = {
  ok: boolean;
  message: string;
  status?: string;
};

const claimIdSchema = z.string().trim().min(1).max(64);
const completionSchema = z.object({
  claimId: claimIdSchema,
  outcome: z.enum(["UPHELD", "DISMISSED"]),
  summary: z.string().trim().min(30).max(1000),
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

export async function startClaimHumanReviewAction(claimId: string): Promise<ActionResult> {
  const parsed = claimIdSchema.safeParse(claimId);
  if (!parsed.success) return { ok: false, message: "Reivindicação inválida." };

  const { user, message } = await getAnalyst();
  if (!user) return { ok: false, message };

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{
        id: string;
        status: string;
        caseId: string;
        caseStatus: string;
      }>>`SELECT
        bc.id AS "id",
        bc.status::text AS "status",
        bc."caseId" AS "caseId",
        sc.status AS "caseStatus"
      FROM "BeneficiaryClaim" bc
      INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
      WHERE bc.id = ${parsed.data}
      FOR UPDATE OF bc, sc`;

      const claim = rows[0];
      if (!claim || claim.caseStatus === "CLOSED" || claim.status === "CLOSED") {
        return { kind: "NOT_FOUND" as const };
      }

      const challenge = await tx.challenge.findFirst({
        where: { claimId: claim.id, status: "OPEN" },
        select: { id: true },
      });
      const activeReview = await tx.complianceOpinion.findFirst({
        where: { claimId: claim.id, status: "IN_PROGRESS" },
        select: { id: true, analystId: true },
      });

      if (activeReview?.analystId === user.id && claim.status === "HUMAN_REVIEW") {
        return { kind: "OK" as const, status: claim.status, alreadyAssigned: true };
      }
      if (activeReview) return { kind: "ASSIGNED" as const };
      if (!canStartHumanReview(user.role, claim.status, Boolean(challenge), false)) {
        return { kind: "CONFLICT" as const };
      }

      const nextStatus = transitionClaim(claim.status as ClaimState, "HUMAN_REVIEW_STARTED");
      const now = new Date();
      const opinion = await tx.complianceOpinion.create({
        data: {
          claimId: claim.id,
          analystId: user.id,
          status: "IN_PROGRESS",
          ruleVersions: [],
          reasons: {
            stage: "HUMAN_REVIEW",
            challengeId: challenge!.id,
            startedAt: now.toISOString(),
          },
        },
        select: { id: true },
      });

      await tx.beneficiaryClaim.update({
        where: { id: claim.id },
        data: { status: nextStatus },
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: claim.caseId,
        action: "HUMAN_REVIEW_STARTED",
        previousState: claim.status,
        newState: nextStatus,
        ruleVersion: "LEGADO-HUMAN-REVIEW-1",
        payload: {
          claimId: claim.id,
          challengeId: challenge!.id,
          opinionId: opinion.id,
          reviewerRole: "ANALYST",
        },
      });

      return { kind: "OK" as const, status: nextStatus, alreadyAssigned: false };
    });

    if (result.kind === "NOT_FOUND") return { ok: false, message: "Reivindicação não localizada." };
    if (result.kind === "ASSIGNED") return { ok: false, message: "Esta reivindicação já está atribuída a outro analista." };
    if (result.kind === "CONFLICT") return { ok: false, message: "A reivindicação não está disponível para início de revisão humana." };

    revalidatePath("/review");
    revalidatePath("/cases");
    return {
      ok: true,
      status: result.status,
      message: result.alreadyAssigned ? "Esta revisão já está atribuída à sua conta." : "Revisão humana iniciada e atribuída à sua conta.",
    };
  } catch {
    return { ok: false, message: "Não foi possível iniciar a revisão. Tente novamente." };
  }
}

export async function completeClaimHumanReviewAction(input: {
  claimId: string;
  outcome: "UPHELD" | "DISMISSED";
  summary: string;
}): Promise<ActionResult> {
  const parsed = completionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Registre uma conclusão objetiva com pelo menos 30 caracteres, sem incluir dados sensíveis." };
  }

  const { user, message } = await getAnalyst();
  if (!user) return { ok: false, message };

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{
        id: string;
        status: string;
        caseId: string;
        caseStatus: string;
      }>>`SELECT
        bc.id AS "id",
        bc.status::text AS "status",
        bc."caseId" AS "caseId",
        sc.status AS "caseStatus"
      FROM "BeneficiaryClaim" bc
      INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
      WHERE bc.id = ${parsed.data.claimId}
      FOR UPDATE OF bc, sc`;

      const claim = rows[0];
      if (!claim || claim.caseStatus === "CLOSED" || claim.status === "CLOSED") {
        return { kind: "NOT_FOUND" as const };
      }

      const [challenge, opinion] = await Promise.all([
        tx.challenge.findFirst({
          where: { claimId: claim.id, status: "OPEN" },
          select: { id: true },
        }),
        tx.complianceOpinion.findFirst({
          where: { claimId: claim.id, analystId: user.id, status: "IN_PROGRESS" },
          select: { id: true },
        }),
      ]);

      if (!canCompleteHumanReview(user.role, claim.status, Boolean(opinion), Boolean(challenge))) {
        return { kind: "CONFLICT" as const };
      }

      const nextStatus = transitionClaim(claim.status as ClaimState, "HUMAN_REVIEW_COMPLETED");
      const now = new Date();

      await tx.challenge.update({
        where: { id: challenge!.id },
        data: { status: parsed.data.outcome, resolvedAt: now },
      });
      await tx.complianceOpinion.update({
        where: { id: opinion!.id },
        data: {
          status: parsed.data.outcome,
          reasons: {
            stage: "HUMAN_REVIEW",
            outcome: parsed.data.outcome,
            summary: parsed.data.summary.trim(),
          },
          reviewedAt: now,
        },
      });
      await tx.beneficiaryClaim.update({
        where: { id: claim.id },
        data: { status: nextStatus },
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: claim.caseId,
        action: "HUMAN_REVIEW_COMPLETED",
        previousState: claim.status,
        newState: nextStatus,
        ruleVersion: "LEGADO-HUMAN-REVIEW-1",
        payload: {
          claimId: claim.id,
          challengeId: challenge!.id,
          opinionId: opinion!.id,
          outcome: parsed.data.outcome,
          summaryLength: parsed.data.summary.trim().length,
          nextStage: "COMPLIANCE_REVIEW",
        },
      });

      return { kind: "OK" as const, status: nextStatus };
    });

    if (result.kind === "NOT_FOUND") return { ok: false, message: "Reivindicação não localizada." };
    if (result.kind === "CONFLICT") {
      return { ok: false, message: "A revisão não está atribuída à sua conta ou já foi concluída." };
    }

    revalidatePath("/review");
    revalidatePath("/cases");
    revalidatePath("/beneficiary");
    return {
      ok: true,
      status: result.status,
      message: parsed.data.outcome === "UPHELD"
        ? "Revisão factual concluída: a contestação foi considerada procedente e encaminhada à análise de conformidade. Nenhum direito foi decidido ou ativo liberado."
        : "Revisão factual concluída: a divergência não foi confirmada e a reivindicação foi encaminhada à análise de conformidade. Nenhum ativo foi liberado.",
    };
  } catch {
    return { ok: false, message: "Não foi possível concluir a revisão. Tente novamente." };
  }
}
