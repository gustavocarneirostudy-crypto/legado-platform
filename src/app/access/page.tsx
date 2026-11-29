import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { getWorkspaceOptions, shouldShowAccessSelector } from "@/lib/domain/workspaces";
import { signOutAction } from "../auth/actions";

export const dynamic = "force-dynamic";

export default async function AccessPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) redirect("/auth/verify-email");

  const user = await ensureAppUser(session.user);
  const [holder, witnessAssignment, beneficiaryClaims] = await Promise.all([
    prisma.holder.findUnique({
      where: { userId: user.id },
      select: { id: true, structureName: true },
    }),
    prisma.trustedWitness.findFirst({
      where: { email: user.email, active: true },
      select: { id: true },
    }),
    prisma.$queryRaw<Array<{ found: boolean }>>`SELECT EXISTS (
      SELECT 1
      FROM "BeneficiaryClaim" bc
      INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
      INNER JOIN "Beneficiary" b ON b.id = bc."beneficiaryId"
      INNER JOIN "BeneficiaryAllocation" ba
        ON ba."beneficiaryId" = b.id
        AND ba."designationVersionId" = sc."designationVersionId"
      WHERE LOWER(COALESCE(NULLIF(ba.instructions #>> '{identitySnapshot,email}', ''), b.email)) = ${user.email}
        AND bc.status::text <> 'CLOSED'
        AND sc.status <> 'CLOSED'
    ) AS "found"`,
  ]);

  const access = {
    hasHolder: Boolean(holder),
    hasBeneficiaryClaims: beneficiaryClaims[0]?.found === true,
    hasWitnessAssignments: Boolean(witnessAssignment),
  };

  if (!holder && !shouldShowAccessSelector(access) && user.role !== "ANALYST") {
    redirect("/setup");
  }

  const options = getWorkspaceOptions(access);

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide access-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>

        <div className="auth-heading">
          <span className="eyebrow">ACESSO SEGURO · CONTEXTOS DISPONÍVEIS</span>
          <h1>Como deseja continuar?</h1>
          <p>Sua conta pode ter mais de um vínculo. Escolha o espaço que deseja acessar; cada contexto mantém suas próprias permissões.</p>
        </div>

        <div className="access-options">
          {options.map((option) => (
            <Link className="access-option" href={option.href} key={option.key}>
              <span className="access-option-copy">
                <span className="eyebrow">{option.eyebrow}</span>
                <strong>{option.title}</strong>
                <small>{option.description}</small>
              </span>
              <span className="access-option-arrow" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
        {!shouldShowAccessSelector(access) && holder && (
          <p className="access-single-context">Sua conta possui apenas o contexto de titular no momento. Os portais de beneficiário e testemunha aparecerão aqui quando houver vínculos confirmados.</p>
        )}
        {user.role === "ANALYST" && (
          <Link className="access-option" href="/review">
            <span className="access-option-copy">
              <span className="eyebrow">PERMISSÃO DE ANALISTA</span>
              <strong>Painel de revisão humana</strong>
              <small>Consultar contestações abertas e revisar reivindicações atribuídas à sua conta.</small>
            </span>
            <span className="access-option-arrow" aria-hidden="true">→</span>
          </Link>
        )}

        <p className="auth-note">O acesso a um portal não comprova identidade civil, parentesco ou direito sucessório. Não compartilhe documentos ou credenciais por canais não validados.</p>
        <form action={signOutAction} className="access-signout">
          <button className="workspace-signout" type="submit">Sair da conta</button>
        </form>
      </section>
    </main>
  );
}
