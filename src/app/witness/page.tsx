import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { WitnessPortal } from "./WitnessPortal";
import { signOutAction } from "../auth/actions";

export const dynamic = "force-dynamic";

export default async function WitnessPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
  const holderProfile = await prisma.holder.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  const rows = await prisma.trustedWitness.findMany({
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

  const assignments = rows.map((assignment) => {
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
            reportedAt: activeCase.reportedAt.toISOString(),
            claimsCount: claims.length,
            confirmationCount,
            isReporter,
            alreadyConfirmed,
            canConfirm: activeCase.status === "REPORTED" && !isReporter && !alreadyConfirmed && claims.length > 0,
          }
        : null,
    };
  });

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">PORTAL DA TESTEMUNHA</span>
          <h1>Estruturas vinculadas</h1>
          <p>As estruturas abaixo cadastraram seu endereço como contato de confiança.</p>
        </div>
        <WitnessPortal initialAssignments={assignments} />
        <p className="auth-footer"><Link href="/access">Alternar contexto de acesso</Link></p>
        {holderProfile ? (
          <p className="auth-footer"><Link href="/">Ir para meu painel</Link></p>
        ) : (
          <form action={signOutAction} className="auth-footer">
            <button className="workspace-signout" type="submit">Sair da conta</button>
          </form>
        )}
      </section>
    </main>
  );
}
