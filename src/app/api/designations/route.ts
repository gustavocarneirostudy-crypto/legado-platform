import { NextResponse } from "next/server";
import { Prisma, JurisdictionCode } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { appendAuditEvent } from "@/lib/audit/append-event";
import { acquireAdvisoryTransactionLock } from "@/lib/db/advisory-lock";
import { validateDesignationAllocations } from "@/lib/domain/designations";
import {
  createBeneficiaryInstructions,
  matchExistingBeneficiary,
  normalizeBeneficiaryEmail,
} from "@/lib/domain/beneficiary-identity";

export const runtime = "nodejs";

class AmbiguousBeneficiaryIdentityError extends Error {
  constructor() {
    super("A identidade de um beneficiário corresponde a mais de um registro.");
    this.name = "AmbiguousBeneficiaryIdentityError";
  }
}

const beneficiarySchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(256).optional(),
  phone: z.string().trim().max(32).optional(),
  jurisdiction: z.nativeEnum(JurisdictionCode),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  relationship: z.string().trim().max(80).optional(),
  percentage: z.number().finite().positive().max(100),
});

const schema = z.object({
  note: z.string().trim().max(500).optional(),
  beneficiaries: z.array(beneficiarySchema).min(1).max(25),
}).superRefine((value, context) => {
  const keys = value.beneficiaries.map((item) =>
    item.email?.trim().toLowerCase() ?? item.fullName.trim().toLowerCase() + "|" + item.jurisdiction
  );
  if (new Set(keys).size !== keys.length) {
    context.addIssue({
      code: "custom",
      path: ["beneficiaries"],
      message: "Há beneficiários duplicados pelo mesmo e-mail ou nome e jurisdição.",
    });
  }
  for (const [index, item] of value.beneficiaries.entries()) {
    if (item.dateOfBirth) {
      const date = new Date(item.dateOfBirth + "T00:00:00.000Z");
      if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== item.dateOfBirth) {
        context.addIssue({
          code: "custom",
          path: ["beneficiaries", index, "dateOfBirth"],
          message: "Data de nascimento inválida.",
        });
      }
    }
  }
});

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) return NextResponse.json({ error: "Cadastre primeiro a estrutura do titular." }, { status: 409 });

  const designations = await prisma.designationVersion.findMany({
    where: { holderId: holder.id },
    orderBy: { version: "desc" },
    include: { allocations: { include: { beneficiary: true } } },
  });
  return NextResponse.json({ designations });
}

export async function POST(request: Request) {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados inválidos.", details: parsed.error.flatten() }, { status: 400 });
  }

  const validation = validateDesignationAllocations(
    parsed.data.beneficiaries.map((item, index) => ({
      beneficiaryId: String(index),
      percentage: item.percentage,
    })),
  );
  if (!validation.valid) {
    return NextResponse.json({ error: "Distribuição de percentuais inválida.", details: validation.errors, total: validation.total }, { status: 422 });
  }

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) return NextResponse.json({ error: "Cadastre primeiro a estrutura do titular." }, { status: 409 });

  try {
    const designation = await prisma.$transaction(async (tx) => {
      await acquireAdvisoryTransactionLock(tx, "holder", holder.id);

      const latest = await tx.designationVersion.findFirst({
        where: { holderId: holder.id },
        orderBy: { version: "desc" },
        select: { version: true },
      });
      const now = new Date();

      await tx.designationVersion.updateMany({
        where: { holderId: holder.id, active: true },
        data: { active: false, revokedAt: now },
      });

      const version = await tx.designationVersion.create({
        data: {
          holderId: holder.id,
          version: (latest?.version ?? 0) + 1,
          note: parsed.data.note,
          active: true,
          activatedAt: now,
        },
      });

      const allocations: Prisma.BeneficiaryAllocationGetPayload<{ include: { beneficiary: true } }>[] = [];
      for (const item of parsed.data.beneficiaries) {
        const normalizedEmail = normalizeBeneficiaryEmail(item.email);
        const identityFilters: Prisma.BeneficiaryWhereInput[] = [
          {
            fullName: { equals: item.fullName, mode: "insensitive" },
            jurisdiction: item.jurisdiction,
          },
        ];
        if (normalizedEmail) identityFilters.push({ email: normalizedEmail });

        const candidates = await tx.beneficiary.findMany({
          where: {
            allocations: {
              some: { designationVersion: { holderId: holder.id } },
            },
            OR: identityFilters,
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            jurisdiction: true,
            dateOfBirth: true,
          },
        });

        const match = matchExistingBeneficiary(item, candidates);
        if (match.status === "ambiguous") throw new AmbiguousBeneficiaryIdentityError();

        // Beneficiary is a stable identity record. Version-specific personal data
        // is stored in allocation.instructions so older designations stay unchanged.
        const beneficiary = match.status === "matched"
          ? await tx.beneficiary.findUniqueOrThrow({ where: { id: match.beneficiaryId } })
          : await tx.beneficiary.create({
              data: {
                fullName: item.fullName,
                email: normalizedEmail,
                phone: item.phone?.trim() || null,
                jurisdiction: item.jurisdiction,
                dateOfBirth: item.dateOfBirth ? new Date(item.dateOfBirth + "T00:00:00.000Z") : null,
              },
            });

        const allocation = await tx.beneficiaryAllocation.create({
          data: {
            designationVersionId: version.id,
            beneficiaryId: beneficiary.id,
            percentage: new Prisma.Decimal(item.percentage),
            instructions: createBeneficiaryInstructions(item) as Prisma.InputJsonObject,
          },
          include: { beneficiary: true },
        });
        allocations.push(allocation);
      }

      await appendAuditEvent(tx, {
        actorId: user.id,
        action: "DESIGNATION_VERSION_ACTIVATED",
        ruleVersion: "LEGADO-DESIGNATION-1",
        payload: {
          holderId: holder.id,
          designationVersionId: version.id,
          version: version.version,
          allocations: allocations.map((item) => ({
            beneficiaryId: item.beneficiaryId,
            percentage: item.percentage.toString(),
          })),
        } as Prisma.InputJsonObject,
      });

      return { ...version, allocations };
    });

    return NextResponse.json({ designation }, { status: 201 });
  } catch (error) {
    if (error instanceof AmbiguousBeneficiaryIdentityError) {
      return NextResponse.json({
        error: "Não foi possível identificar com segurança um beneficiário já cadastrado. Confira o e-mail e a data de nascimento ou solicite revisão antes de criar uma nova versão.",
      }, { status: 409 });
    }
    return NextResponse.json({ error: "Não foi possível registrar a nova designação." }, { status: 500 });
  }
}
