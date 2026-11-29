import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { SetupForm } from "./SetupForm";

export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (holder) redirect("/");

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">PRIMEIRO PASSO</span>
          <h1>Registre sua estrutura</h1>
          <p>Cadastre os dados básicos do titular para iniciar uma designação sucessória demonstrativa.</p>
        </div>
        <SetupForm />
        <p className="auth-footer">Já recebeu uma comunicação? <Link href="/beneficiary">Portal do beneficiário</Link></p>
        <p className="auth-footer">Foi cadastrado como testemunha? <Link href="/witness">Portal da testemunha</Link></p>
      </section>
    </main>
  );
}
