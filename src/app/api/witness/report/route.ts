import { NextResponse } from "next/server";
import { ClaimStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { appendAuditEvent } from "@/lib/audit/append-event";

export const runtime = "nodejs";

const schema = z.object({
  holderId: z.string().min(1).max(64),
});

class ActiveCaseExistsError extends Error {}
class ActiveDesignationMissingError extends Error {}
class WitnessNotAuthorizedError extends Error {}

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
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${parsed.data.holderId}))`;

      const witness = await tx.trustedWitness.findFirst({
        where: {
          holderId: parsed.data.holderId,
          email: user.email,
          active: true,
        },
        select: { id: true, holderId: true },
      });
      if (!witness) throw new WitnessNotAuthorizedError();

      const existingCase = await tx.successionCase.findFirst({
        where: { holderId: witness.holderId, status: { not: "CLOSED" } },
        select: { id: true },
      });
      if (existingCase) throw new ActiveCaseExistsError();

      const designation = await tx.designationVersion.findFirst({
        where: { holderId: witness.holderId, active: true },
        include: { allocations: true },
      });
      if (!designation || designation.allocations.length === 0) {
        throw new ActiveDesignationMissingError();
      }

      const successionCase = await tx.successionCase.create({
        data: {
          holderId: witness.holderId,
          designationVersionId: designation.id,
          status: "REPORTED",
          openedBy: user.id,
        },
      });

      await tx.beneficiaryClaim.createMany({
        data: designation.allocations.map((allocation) => ({
          caseId: successionCase.id,
          beneficiaryId: allocation.beneficiaryId,
          percentage: allocation.percentage,
          status: ClaimStatus.REPORTED,
        })),
      });

      await appendAuditEvent(tx, {
        actorId: user.id,
        caseId: successionCase.id,
        action: "SUCCESSION_CASE_REPORTED",
        previousState: null,
        newState: "REPORTED",
        ruleVersion: "LEGADO-CASE-1",
        payload: {
          holderId: witness.holderId,
          designationVersionId: designation.id,
          claimsCreated: designation.allocations.length,
          witnessId: witness.id,
        } as Prisma.InputJsonObject,
      });

      return {
        caseId: successionCase.id,
        status: successionCase.status,
        reportedAt: successionCase.reportedAt,
        claimsCreated: designation.allocations.length,
      };
    });

    return NextResponse.json({ result }, { status: 201 });
  } catch (error) {
    if (error instanceof WitnessNotAuthorizedError) {
      return NextResponse.json({ error: "Não foi possível validar esta solicitação." }, { status: 404 });
    }
    if (error instanceof ActiveCaseExistsError) {
      return NextResponse.json({ error: "Já existe um processo sucessório em andamento para esta estrutura." }, { status: 409 });
    }
    if (error instanceof ActiveDesignationMissingError) {
      return NextResponse.json({ error: "Não existe uma designação ativa para iniciar o processo." }, { status: 409 });
    }
    return NextResponse.json({ error: "Não foi possível registrar a comunicação." }, { status: 500 });
  }
}
