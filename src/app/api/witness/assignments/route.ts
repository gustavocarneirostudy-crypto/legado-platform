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
            select: {
              id: true,
              status: true,
              reportedAt: true,
              openedBy: true,
              claims: {
                select: {
                  confirmations: { select: { witnessId: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({
    assignments: assignments.map((assignment) => {
      const activeCase = assignment.holder.successionCases[0];
      const claims = activeCase?.claims ?? [];
      const confirmationCount = claims.length > 0
        ? Math.min(...claims.map((claim) => new Set(claim.confirmations.map((item) => item.witnessId)).size))
        : 0;
      const alreadyConfirmed = claims.length > 0 &&
        claims.every((claim) => claim.confirmations.some((item) => item.witnessId === assignment.id));
      const isReporter = activeCase?.openedBy === user.id;

      return {
        witnessId: assignment.id,
        holderId: assignment.holder.id,
        holderName: assignment.holder.fullName,
        structureName: assignment.holder.structureName,
        jurisdiction: assignment.holder.jurisdiction,
        activeCase: activeCase
          ? {
              id: activeCase.id,
              status: activeCase.status,
              reportedAt: activeCase.reportedAt,
              claimsCount: claims.length,
              confirmationCount,
              isReporter,
              alreadyConfirmed,
              canConfirm: activeCase.status === "REPORTED" && !isReporter && !alreadyConfirmed && claims.length > 0,
            }
          : null,
      };
    }),
  });
}
