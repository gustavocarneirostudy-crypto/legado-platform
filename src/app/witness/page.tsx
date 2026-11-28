import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { WitnessPortal } from "./WitnessPortal";

export const dynamic = "force-dynamic";

export default async function WitnessPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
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
            select: { id: true, status: true, reportedAt: true },
          },
        },
      },
    },
  });

  const assignments = rows.map((assignment) => ({
    witnessId: assignment.id,
    holderId: assignment.holder.id,
    holderName: assignment.holder.fullName,
    structureName: assignment.holder.structureName,
    jurisdiction: assignment.holder.jurisdiction,
    activeCase: assignment.holder.successionCases[0]
      ? {
          id: assignment.holder.successionCases[0].id,
          status: assignment.holder.successionCases[0].status,
          reportedAt: assignment.holder.successionCases[0].reportedAt.toISOString(),
        }
      : null,
  }));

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
        <p className="auth-footer"><Link href="/">Ir para meu painel</Link></p>
      </section>
    </main>
  );
}
