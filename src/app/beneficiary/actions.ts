"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { transitionClaim, type ClaimState } from "@/lib/domain/state-machine";
import { isContestationOpen } from "@/lib/domain/contestation";
import {
  canAssociateBeneficiaryAccount,
  isBeneficiaryAccountLinkActive,
} from "@/lib/domain/beneficiary-account-link";

type ActionResult = {
  ok: boolean;
  message: string;
  status?: string;
};

const claimIdSchema = z.string().trim().min(1).max(64);

export async function startBeneficiaryContactAction(claimId: string): Promise<ActionResult> {
  const parsed = claimIdSchema.safeParse(claimId);
  if (!parsed.success) {
    return { ok: false, message: "Não foi possível validar esta solicitação." };
  }

  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { ok: false, message: "Entre na sua conta para continuar." };
  }

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) {
    return { ok: false, message: "Confirme seu e-mail antes de solicitar contato." };
  }

  const user = await ensureAppUser(session.user);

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
        sc.id AS "caseId",
        sc.status AS "caseStatus"
      FROM "BeneficiaryClaim" bc
      INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
      INNER JOIN "Beneficiary" b ON b.id = bc."beneficiaryId"
      INNER JOIN "BeneficiaryAllocation" ba
        ON ba."beneficiaryId" = b.id
        AND ba."designationVersionId" = sc."designationVersionId"
      INNER JOIN "BeneficiaryAccountLink" bal
        ON bal."beneficiaryId" = b.id
        AND bal."userId" = ${user.id}
        AND bal.status::text <> 'REVOKED'
      WHERE bc.id = ${parsed.data}
        AND LOWER(COALESCE(NULLIF(ba.instructions #>> '{identitySnapshot,email}', ''), b.email)) = ${user.email}
      FOR UPDATE OF bc, sc`;

      const claim = rows[0];
      if (!claim || claim.caseStatus === "CLOSED" || claim.status === "CLOSED") {
        return { kind: "NOT_FOUND" as const };
      }

      if (claim.status === "CONTACT_PENDING") {
        return { kind: "OK" as const, status: claim.status, alreadyRequested: true };
      }

      if (claim.status !== "REPORTED") {
        return { kind: "CONFLICT" as const };
      }

      const nextStatus = transitionClaim(claim.status as ClaimState, "CONTACT_SENT");
      await tx.beneficiaryClaim.update({
        where: { id: claim.id },
        data: { status: nextStatus },
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: claim.caseId,
        action: "BENEFICIARY_CONTACT_REQUESTED",
        previousState: claim.status,
        newState: nextStatus,
        ruleVersion: "LEGADO-BENEFICIARY-1",
        payload: {
          claimId: claim.id,
          channel: "BENEFICIARY_PORTAL",
          effect: "CONTACT_REQUEST_ONLY",
        },
      });

      return { kind: "OK" as const, status: nextStatus, alreadyRequested: false };
    });

    if (result.kind === "NOT_FOUND") {
      return { ok: false, message: "Não foi possível localizar uma solicitação disponível para esta conta." };
    }
    if (result.kind === "CONFLICT") {
      return { ok: false, message: "Este processo já avançou para outra etapa. Consulte as orientações exibidas no portal." };
    }

    revalidatePath("/beneficiary");
    return {
      ok: true,
      status: result.status,
      message: result.alreadyRequested
        ? "Sua solicitação de contato já está registrada."
        : "Solicitação de contato registrada. A estrutura ainda precisa confirmar o contato por um canal seguro.",
    };
  } catch {
    return { ok: false, message: "Não foi possível registrar a solicitação agora. Tente novamente." };
  }
}

const challengeSchema = z.object({
  claimId: z.string().trim().min(1).max(64),
  category: z.enum(["IDENTITY", "RELATIONSHIP", "LEGAL_REPRESENTATION", "DOCUMENT", "OTHER"]),
  reason: z.string().trim().min(30).max(1000),
}).strict();


export async function submitBeneficiaryChallengeAction(input: {
  claimId: string;
  category: "IDENTITY" | "RELATIONSHIP" | "LEGAL_REPRESENTATION" | "DOCUMENT" | "OTHER";
  reason: string;
}): Promise<ActionResult> {
  const parsed = challengeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: "Descreva a divergência com pelo menos 30 caracteres, sem incluir dados sensíveis." };
  }

  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { ok: false, message: "Entre na sua conta para continuar." };
  }

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) {
    return { ok: false, message: "Confirme seu e-mail antes de registrar uma contestação." };
  }

  const user = await ensureAppUser(session.user);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{
        id: string;
        status: string;
        caseId: string;
        caseStatus: string;
        beneficiaryId: string;
        contestationDeadline: Date | null;
      }>>`SELECT
        bc.id AS "id",
        bc.status::text AS "status",
        bc."caseId" AS "caseId",
        sc.status AS "caseStatus",
        bc."beneficiaryId" AS "beneficiaryId",
        bc."contestationDeadline" AS "contestationDeadline"
      FROM "BeneficiaryClaim" bc
      INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
      INNER JOIN "Beneficiary" b ON b.id = bc."beneficiaryId"
      INNER JOIN "BeneficiaryAllocation" ba
        ON ba."beneficiaryId" = b.id
        AND ba."designationVersionId" = sc."designationVersionId"
      INNER JOIN "BeneficiaryAccountLink" bal
        ON bal."beneficiaryId" = b.id
        AND bal."userId" = ${user.id}
        AND bal.status::text <> 'REVOKED'
      WHERE bc.id = ${parsed.data.claimId}
        AND LOWER(COALESCE(NULLIF(ba.instructions #>> '{identitySnapshot,email}', ''), b.email)) = ${user.email}
      FOR UPDATE OF bc, sc`;

      const claim = rows[0];
      if (!claim || claim.caseStatus === "CLOSED" || claim.status === "CLOSED") {
        return { kind: "NOT_FOUND" as const };
      }

      const existingChallenge = await tx.challenge.findFirst({
        where: { claimId: claim.id, status: "OPEN" },
        select: { id: true },
      });
      if (existingChallenge) {
        return {
          kind: "OK" as const,
          status: claim.status,
          alreadySubmitted: true,
        };
      }

      if (!isContestationOpen(claim.status, claim.contestationDeadline, new Date())) {
        return { kind: "CONFLICT" as const };
      }

      const nextStatus = transitionClaim(claim.status as ClaimState, "CHALLENGE_OPENED");
      const challenge = await tx.challenge.create({
        data: {
          claimId: claim.id,
          submittedByBeneficiaryId: claim.beneficiaryId,
          status: "OPEN",
          reason: `Categoria: ${parsed.data.category}\n${parsed.data.reason.trim()}`,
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
        action: "BENEFICIARY_CHALLENGE_OPENED",
        previousState: claim.status,
        newState: nextStatus,
        ruleVersion: "LEGADO-CONTESTATION-1",
        payload: {
          challengeId: challenge.id,
          claimId: claim.id,
          category: parsed.data.category,
          channel: "BENEFICIARY_PORTAL",
          effect: "CLAIM_SUSPENDED_PENDING_HUMAN_REVIEW",
        },
      });

      return {
        kind: "OK" as const,
        status: nextStatus,
        alreadySubmitted: false,
      };
    });

    if (result.kind === "NOT_FOUND") {
      return { ok: false, message: "Não foi possível localizar uma reivindicação disponível para esta conta." };
    }
    if (result.kind === "CONFLICT") {
      return { ok: false, message: "O prazo de contestação não está aberto ou já terminou. Consulte a estrutura por um canal oficial." };
    }

    revalidatePath("/beneficiary");
    return {
      ok: true,
      status: result.status,
      message: result.alreadySubmitted
        ? "Já existe uma contestação aberta para esta reivindicação."
        : "Contestação registrada. Esta reivindicação foi suspensa e aguarda revisão humana. Nenhuma transferência será autorizada por este registro.",
    };
  } catch {
    return { ok: false, message: "Não foi possível registrar a contestação agora. Tente novamente." };
  }
}


export async function linkBeneficiaryAccountAction(claimId: string): Promise<ActionResult> {
  const parsed = claimIdSchema.safeParse(claimId);
  if (!parsed.success) {
    return { ok: false, message: "Não foi possível validar esta solicitação." };
  }

  const { data: session } = await auth.getSession();
  if (!session?.user) {
    return { ok: false, message: "Entre na sua conta para continuar." };
  }

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) {
    return { ok: false, message: "Confirme seu e-mail antes de associar a conta." };
  }

  const user = await ensureAppUser(session.user);

  try {
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{
        id: string;
        beneficiaryId: string;
        caseId: string;
        claimStatus: string;
        caseStatus: string;
        designatedEmail: string | null;
      }>>`SELECT
        bc.id AS "id",
        bc."beneficiaryId" AS "beneficiaryId",
        sc.id AS "caseId",
        bc.status::text AS "claimStatus",
        sc.status AS "caseStatus",
        LOWER(COALESCE(NULLIF(ba.instructions #>> '{identitySnapshot,email}', ''), b.email)) AS "designatedEmail"
      FROM "BeneficiaryClaim" bc
      INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
      INNER JOIN "Beneficiary" b ON b.id = bc."beneficiaryId"
      INNER JOIN "BeneficiaryAllocation" ba
        ON ba."beneficiaryId" = b.id
        AND ba."designationVersionId" = sc."designationVersionId"
      WHERE bc.id = ${parsed.data}
      FOR UPDATE OF bc, sc`;

      const claim = rows[0];
      if (!claim || !canAssociateBeneficiaryAccount({
        accountEmail: user.email,
        designatedEmail: claim.designatedEmail,
        emailVerified: sessionUser.emailVerified === true,
        claimStatus: claim.claimStatus,
        caseStatus: claim.caseStatus,
      })) {
        return { kind: "NOT_FOUND" as const };
      }

      const existing = await tx.beneficiaryAccountLink.findUnique({
        where: {
          userId_beneficiaryId: {
            userId: user.id,
            beneficiaryId: claim.beneficiaryId,
          },
        },
        select: { id: true, status: true },
      });

      if (existing) {
        if (!isBeneficiaryAccountLinkActive(existing.status)) {
          return { kind: "REVOKED" as const };
        }
        return {
          kind: "OK" as const,
          status: existing.status,
          alreadyLinked: true,
        };
      }

      await tx.beneficiaryAccountLink.create({
        data: {
          userId: user.id,
          beneficiaryId: claim.beneficiaryId,
          status: "EMAIL_CONFIRMED",
        },
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: claim.caseId,
        action: "BENEFICIARY_ACCOUNT_LINKED",
        previousState: null,
        newState: "EMAIL_CONFIRMED",
        ruleVersion: "LEGADO-IDENTITY-LINK-1",
        payload: {
          claimId: claim.id,
          beneficiaryId: claim.beneficiaryId,
          associationMethod: "VERIFIED_EMAIL",
          civilIdentityVerified: false,
          relationshipVerified: false,
        },
      });

      return {
        kind: "OK" as const,
        status: "EMAIL_CONFIRMED",
        alreadyLinked: false,
      };
    });

    if (result.kind === "NOT_FOUND") {
      return {
        ok: false,
        message: "Não foi possível validar uma associação disponível para esta conta.",
      };
    }
    if (result.kind === "REVOKED") {
      return {
        ok: false,
        message: "Este vínculo foi revogado e não pode ser reativado automaticamente. Solicite uma revisão por um canal oficial.",
      };
    }

    revalidatePath("/beneficiary");
    revalidatePath("/access");
    return {
      ok: true,
      status: result.status,
      message: result.alreadyLinked
        ? result.status === "IDENTITY_VERIFIED"
          ? "Sua conta já está associada e a verificação de identidade civil foi registrada. O parentesco e o direito sucessório continuam pendentes."
          : "Sua conta já está associada a este registro por e-mail confirmado. A identidade civil e o parentesco continuam pendentes."
        : "Conta associada por e-mail confirmado. Isso não comprova identidade civil, parentesco ou direito sucessório.",
    };
  } catch {
    return {
      ok: false,
      message: "Não foi possível associar a conta agora. Tente novamente.",
    };
  }
}
