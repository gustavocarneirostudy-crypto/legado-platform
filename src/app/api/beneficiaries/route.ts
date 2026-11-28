import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";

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
    beneficiaries: allocations.map((item) => ({
      ...item.beneficiary,
      allocation: {
        percentage: item.percentage.toString(),
        designationVersion: item.designationVersion.version,
        active: item.designationVersion.active,
      },
    })),
  });
}
