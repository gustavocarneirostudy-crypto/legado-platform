import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { BeneficiaryManager } from "./BeneficiaryManager";
import { readBeneficiarySnapshot } from "@/lib/domain/beneficiary-identity";

export const dynamic = "force-dynamic";

export default async function BeneficiariesPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) redirect("/setup");

  const rows = await prisma.designationVersion.findMany({
    where: { holderId: holder.id },
    orderBy: { version: "desc" },
    include: { allocations: { include: { beneficiary: true } } },
  });

  const designations = rows.map((row) => ({
    version: row.version,
    active: row.active,
    createdAt: row.createdAt.toISOString(),
    allocations: row.allocations.map((allocation) => {
      const snapshot = readBeneficiarySnapshot(allocation.instructions, {
        fullName: allocation.beneficiary.fullName,
        email: allocation.beneficiary.email,
        phone: allocation.beneficiary.phone,
        jurisdiction: allocation.beneficiary.jurisdiction,
        dateOfBirth: allocation.beneficiary.dateOfBirth?.toISOString().slice(0, 10) ?? null,
        relationship: null,
      });
      return {
        percentage: allocation.percentage.toString(),
        beneficiary: {
          id: allocation.beneficiary.id,
          fullName: snapshot.fullName,
          email: snapshot.email,
          jurisdiction: snapshot.jurisdiction,
        },
      };
    }),
  }));

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">REGISTRO SUCESSÓRIO</span>
          <h1>Beneficiários</h1>
          <p>Estrutura: {holder.structureName}. Titular: {holder.fullName}. Jurisdição de referência: {holder.jurisdiction}.</p>
        </div>
        <BeneficiaryManager defaultJurisdiction={holder.jurisdiction} designations={designations} />
        <p className="auth-footer"><Link href="/">Voltar ao painel</Link></p>
        <p className="auth-note">Versões e alterações são registradas na trilha de auditoria. As jurisdições e regras atuais são fictícias e servem apenas para demonstração.</p>
      </section>
    </main>
  );
}
