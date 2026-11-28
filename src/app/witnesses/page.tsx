import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { WitnessManager } from "./WitnessManager";

export const dynamic = "force-dynamic";

export default async function WitnessesPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) redirect("/setup");

  const witnesses = await prisma.trustedWitness.findMany({
    where: { holderId: holder.id },
    orderBy: [{ active: "desc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, active: true },
  });

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">REDE DE CONFIANÇA</span>
          <h1>Testemunhas</h1>
          <p>Estrutura: {holder.structureName}. Cadastre pessoas que poderão comunicar um evento sucessório usando uma conta verificada.</p>
        </div>
        <WitnessManager initialWitnesses={witnesses} />
        <p className="auth-footer"><Link href="/">Voltar ao painel</Link></p>
        <p className="auth-note">A comunicação de um evento apenas inicia o processo. Certidão de óbito, identidade, vínculo, confirmações independentes e revisão jurídica continuam obrigatórios.</p>
      </section>
    </main>
  );
}
