import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";
import { readBeneficiarySnapshot } from "@/lib/domain/beneficiary-identity";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) return NextResponse.json({ error: "Cadastre primeiro a estrutura do titular." }, { status: 409 });

  const allocations = await prisma.beneficiaryAllocation.findMany({
    where: { designationVersion: { holderId: holder.id } },
    include: {
      beneficiary: true,
      designationVersion: { select: { version: true, active: true, createdAt: true } },
    },
  });

  return NextResponse.json({
    beneficiaries: allocations.map((item) => {
      const snapshot = readBeneficiarySnapshot(item.instructions, {
        fullName: item.beneficiary.fullName,
        email: item.beneficiary.email,
        phone: item.beneficiary.phone,
        jurisdiction: item.beneficiary.jurisdiction,
        dateOfBirth: item.beneficiary.dateOfBirth?.toISOString().slice(0, 10) ?? null,
        relationship: null,
      });
      return {
        id: item.beneficiary.id,
        ...snapshot,
        allocation: {
          percentage: item.percentage.toString(),
          designationVersion: item.designationVersion.version,
          active: item.designationVersion.active,
        },
      };
    }),
  });
}
