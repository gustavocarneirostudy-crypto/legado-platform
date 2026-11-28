import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAppUser } from "@/lib/auth/require-app-user";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireAppUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const assignments = await prisma.trustedWitness.findMany({
    where: { email: user.email, active: true },
    include: {
      holder: {
        select: {
          id: true,
          fullName: true,
          structureName: true,
          jurisdiction: true,
          successionCases: {
            where: { status: { not: "CLOSED" } },
            orderBy: { reportedAt: "desc" },
            take: 1,
            select: { id: true, status: true, reportedAt: true },
          },
        },
      },
    },
  });

  return NextResponse.json({
    assignments: assignments.map((assignment) => ({
      witnessId: assignment.id,
      holderId: assignment.holder.id,
      holderName: assignment.holder.fullName,
      structureName: assignment.holder.structureName,
      jurisdiction: assignment.holder.jurisdiction,
      activeCase: assignment.holder.successionCases[0]
        ? {
            id: assignment.holder.successionCases[0].id,
            status: assignment.holder.successionCases[0].status,
            reportedAt: assignment.holder.successionCases[0].reportedAt,
          }
        : null,
    })),
  });
}
