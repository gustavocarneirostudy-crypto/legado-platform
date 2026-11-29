import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { acquireAdvisoryTransactionLock } from "@/lib/db/advisory-lock";

export const runtime = "nodejs";

const schema = z.object({
  holderId: z.string().min(1).max(64),
}).strict();

class WitnessNotAuthorizedError extends Error {}
class CaseUnavailableError extends Error {}
class ReporterCannotConfirmError extends Error {}
class AlreadyConfirmedError extends Error {}

export async function POST(request: Request) {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Solicitação inválida." }, { status: 400 });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      await acquireAdvisoryTransactionLock(tx, "holder", parsed.data.holderId);

      const witness = await tx.trustedWitness.findFirst({
        where: {
          holderId: parsed.data.holderId,
          email: user.email,
          active: true,
        },
        select: { id: true, holderId: true },
      });
      if (!witness) throw new WitnessNotAuthorizedError();

      const successionCase = await tx.successionCase.findFirst({
        where: { holderId: witness.holderId, status: "REPORTED" },
        orderBy: { reportedAt: "desc" },
        include: { claims: { select: { id: true } } },
      });
      if (!successionCase || successionCase.claims.length === 0) {
        throw new CaseUnavailableError();
      }
      if (successionCase.openedBy === user.id) {
        throw new ReporterCannotConfirmError();
      }

      const created = await tx.confirmation.createMany({
        data: successionCase.claims.map((claim) => ({
          claimId: claim.id,
          witnessId: witness.id,
        })),
        skipDuplicates: true,
      });
      if (created.count === 0) throw new AlreadyConfirmedError();

      const refreshedClaims = await tx.beneficiaryClaim.findMany({
        where: { caseId: successionCase.id },
        select: { confirmations: { select: { witnessId: true } } },
      });
      const confirmationCount = refreshedClaims.length > 0
        ? Math.min(...refreshedClaims.map((claim) => new Set(claim.confirmations.map((item) => item.witnessId)).size))
        : 0;

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: successionCase.id,
        action: "SUCCESSION_CASE_CONFIRMED",
        previousState: successionCase.status,
        newState: successionCase.status,
        ruleVersion: "LEGADO-CONFIRMATION-1",
        payload: {
          holderId: witness.holderId,
          witnessId: witness.id,
          confirmationsCreated: created.count,
          claimCount: successionCase.claims.length,
        },
      });

      return {
        caseId: successionCase.id,
        confirmationsCreated: created.count,
        claimCount: successionCase.claims.length,
        confirmationCount,
      };
    });

    return NextResponse.json({
      result,
      disclaimer: "Confirmação de testemunha registrada. Ela não substitui documentos oficiais nem revisão humana.",
    }, { status: 201 });
  } catch (error) {
    if (error instanceof WitnessNotAuthorizedError) {
      return NextResponse.json({ error: "Não foi possível validar esta solicitação." }, { status: 404 });
    }
    if (error instanceof CaseUnavailableError) {
      return NextResponse.json({ error: "Não há processo disponível para confirmação." }, { status: 404 });
    }
    if (error instanceof ReporterCannotConfirmError) {
      return NextResponse.json({ error: "Quem comunicou o evento não pode confirmar a própria comunicação." }, { status: 403 });
    }
    if (error instanceof AlreadyConfirmedError) {
      return NextResponse.json({ error: "Sua confirmação já está registrada para este processo." }, { status: 409 });
    }
    return NextResponse.json({ error: "Não foi possível registrar a confirmação." }, { status: 500 });
  }
}
