"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { transitionClaim, type ClaimState } from "@/lib/domain/state-machine";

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
