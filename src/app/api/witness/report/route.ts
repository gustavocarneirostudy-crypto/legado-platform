import { NextResponse } from "next/server";
import { ClaimStatus, Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { acquireAdvisoryTransactionLock } from "@/lib/db/advisory-lock";
import { jurisdictionRulesSchema } from "@/lib/domain/rule-schema";

export const runtime = "nodejs";

const schema = z.object({
  holderId: z.string().min(1).max(64),
}).strict();

class ActiveCaseExistsError extends Error {}
class ActiveDesignationMissingError extends Error {}
class WitnessNotAuthorizedError extends Error {}
class ActiveRuleUnavailableError extends Error {}
class ActiveRuleInvalidError extends Error {}
class InsufficientWitnessPoolError extends Error {
  constructor(readonly required: number, readonly actual: number) {
    super("A estrutura ainda não possui o número mínimo de testemunhas ativas.");
  }
}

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

      const existingCase = await tx.successionCase.findFirst({
        where: { holderId: witness.holderId, status: { not: "CLOSED" } },
        select: { id: true },
      });
      if (existingCase) throw new ActiveCaseExistsError();

      const holder = await tx.holder.findUnique({
        where: { id: witness.holderId },
        select: { jurisdiction: true },
      });
      if (!holder) throw new WitnessNotAuthorizedError();

      const now = new Date();
      const ruleVersion = await tx.ruleVersion.findFirst({
        where: {
          jurisdiction: { code: holder.jurisdiction },
          effectiveAt: { lte: now },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: [{ effectiveAt: "desc" }, { version: "desc" }],
      });
      if (!ruleVersion) throw new ActiveRuleUnavailableError();

      const parsedRules = jurisdictionRulesSchema.safeParse(ruleVersion.rules);
      if (!parsedRules.success) throw new ActiveRuleInvalidError();

      const activeWitnessCount = await tx.trustedWitness.count({
        where: { holderId: witness.holderId, active: true },
      });
      if (activeWitnessCount < parsedRules.data.trustedWitnessPool) {
        throw new InsufficientWitnessPoolError(parsedRules.data.trustedWitnessPool, activeWitnessCount);
      }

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
        ruleVersion: ruleVersion.version,
        payload: {
          holderId: witness.holderId,
          designationVersionId: designation.id,
          claimsCreated: designation.allocations.length,
          witnessId: witness.id,
          activeWitnessCount,
          requiredWitnessPool: parsedRules.data.trustedWitnessPool,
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
    if (error instanceof ActiveRuleUnavailableError) {
      return NextResponse.json({ error: "Não há uma versão de regras vigente para esta jurisdição." }, { status: 503 });
    }
    if (error instanceof ActiveRuleInvalidError) {
      return NextResponse.json({ error: "A configuração de regras vigente precisa ser revisada." }, { status: 503 });
    }
    if (error instanceof InsufficientWitnessPoolError) {
      return NextResponse.json({
        error: `Esta jurisdição exige pelo menos ${error.required} testemunhas ativas antes da comunicação. Atualmente há ${error.actual}.`,
        required: error.required,
        actual: error.actual,
      }, { status: 409 });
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
