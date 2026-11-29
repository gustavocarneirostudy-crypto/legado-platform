import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { readBeneficiarySnapshot } from "@/lib/domain/beneficiary-identity";
import { jurisdictionRulesSchema } from "@/lib/domain/rule-schema";
import { signOutAction } from "./auth/actions";
import { resolveInitialWorkspacePath } from "@/lib/auth/landing-route";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });

  if (!holder) {
    const [witnessAssignment, beneficiaryClaims] = await Promise.all([
      prisma.trustedWitness.findFirst({
        where: { email: user.email, active: true },
        select: { id: true },
      }),
      prisma.$queryRaw<Array<{ id: string }>>`SELECT bc.id
        FROM "BeneficiaryClaim" bc
        INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
        INNER JOIN "Beneficiary" b ON b.id = bc."beneficiaryId"
        INNER JOIN "BeneficiaryAllocation" ba
          ON ba."beneficiaryId" = b.id
          AND ba."designationVersionId" = sc."designationVersionId"
        WHERE LOWER(COALESCE(NULLIF(ba.instructions #>> '{identitySnapshot,email}', ''), b.email)) = ${user.email}
          AND bc.status::text <> 'CLOSED'
          AND sc.status <> 'CLOSED'
        LIMIT 1`,
    ]);

    redirect(resolveInitialWorkspacePath({
      hasActiveWitnessAssignment: Boolean(witnessAssignment),
      hasBeneficiaryClaim: beneficiaryClaims.length > 0,
    }));
  }

  const now = new Date();
  const [activeDesignation, designationVersions, activeWitnesses, activeCases, recentCases, auditCount, structureRule] =
    await Promise.all([
      prisma.designationVersion.findFirst({
        where: { holderId: holder.id, active: true },
        include: { allocations: { include: { beneficiary: true } } },
      }),
      prisma.designationVersion.count({ where: { holderId: holder.id } }),
      prisma.trustedWitness.count({ where: { holderId: holder.id, active: true } }),
      prisma.successionCase.count({ where: { holderId: holder.id, status: { not: "CLOSED" } } }),
      prisma.successionCase.findMany({
        where: { holderId: holder.id },
        orderBy: { reportedAt: "desc" },
        take: 5,
        include: {
          _count: { select: { claims: true } },
          claims: { select: { _count: { select: { confirmations: true } } } },
        },
      }),
      prisma.auditEvent.count({ where: { actorId: user.id } }),
      prisma.ruleVersion.findFirst({
        where: {
          jurisdiction: { code: holder.jurisdiction },
          effectiveAt: { lte: now },
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
        orderBy: [{ effectiveAt: "desc" }, { version: "desc" }],
      }),
    ]);

  const parsedStructureRules = structureRule
    ? jurisdictionRulesSchema.safeParse(structureRule.rules)
    : null;
  const requiredWitnessPool = parsedStructureRules?.success
    ? parsedStructureRules.data.trustedWitnessPool
    : null;

  const allocations = (activeDesignation?.allocations ?? []).map((allocation) => {
    const snapshot = readBeneficiarySnapshot(allocation.instructions, {
      fullName: allocation.beneficiary.fullName,
      email: allocation.beneficiary.email,
      phone: allocation.beneficiary.phone,
      jurisdiction: allocation.beneficiary.jurisdiction,
      dateOfBirth: allocation.beneficiary.dateOfBirth?.toISOString().slice(0, 10) ?? null,
      relationship: null,
    });
    return {
      id: allocation.beneficiary.id,
      fullName: snapshot.fullName,
      email: snapshot.email,
      jurisdiction: snapshot.jurisdiction,
      percentage: allocation.percentage.toString(),
    };
  });

  return (
    <main className="workspace-shell">
      <header className="workspace-header">
        <Link href="/" className="auth-brand workspace-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </Link>
        <div className="workspace-header-actions">
          <span className="workspace-environment">AMBIENTE DE DESENVOLVIMENTO</span>
          <form action={signOutAction}>
            <button className="workspace-signout" type="submit">Sair</button>
          </form>
        </div>
      </header>

      <div className="workspace-main">
        <div className="workspace-heading">
          <div>
            <span className="eyebrow">ÁREA DO TITULAR · {holder.jurisdiction}</span>
            <h1>{holder.structureName}</h1>
            <p>Estrutura registrada por {holder.fullName}. Acompanhe suas designações, testemunhas e processos.</p>
          </div>
          <Link className="workspace-primary-link" href="/beneficiaries">Gerenciar beneficiários</Link>
        </div>

        <section className="workspace-stats">
          <article className="workspace-stat">
            <span>Beneficiários ativos</span>
            <strong>{allocations.length}</strong>
            <small>{activeDesignation ? `Designação versão ${activeDesignation.version}` : "Nenhuma designação ativa"}</small>
          </article>
          <article className="workspace-stat">
            <span>Testemunhas ativas</span>
            <strong>{activeWitnesses}</strong>
            <small>{requiredWitnessPool ? `${requiredWitnessPool} mínimo exigido pela jurisdição` : "Contatos de confiança"}</small>
          </article>
          <article className="workspace-stat">
            <span>Processos em andamento</span>
            <strong>{activeCases}</strong>
            <small>Comunicações não encerradas</small>
          </article>
          <article className="workspace-stat">
            <span>Versões registradas</span>
            <strong>{designationVersions}</strong>
            <small>{auditCount} eventos registrados por esta conta</small>
          </article>
        </section>

        <section className="workspace-grid">
          <article className="workspace-panel">
            <div className="workspace-panel-heading">
              <div>
                <span className="eyebrow">DESIGNAÇÃO ATUAL</span>
                <h2>Beneficiários</h2>
              </div>
              <Link href="/beneficiaries">Ver histórico</Link>
            </div>
            {allocations.length === 0 ? (
              <div className="workspace-empty">
                <strong>Nenhuma designação cadastrada</strong>
                <p>Registre seus beneficiários e distribua as participações em uma nova versão.</p>
                <Link href="/beneficiaries">Cadastrar beneficiários</Link>
              </div>
            ) : (
              <div className="workspace-allocation-list">
                {allocations.map((allocation) => (
                  <div className="workspace-allocation" key={allocation.id}>
                    <div>
                      <strong>{allocation.fullName}</strong>
                      <span>{allocation.email || allocation.jurisdiction}</span>
                    </div>
                    <b>{allocation.percentage}%</b>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="workspace-panel">
            <div className="workspace-panel-heading">
              <div>
                <span className="eyebrow">ACESSO E CONTROLE</span>
                <h2>Gerenciar estrutura</h2>
              </div>
            </div>
            <div className="workspace-action-list">
              <Link href="/beneficiaries">
                <span><strong>Beneficiários</strong><small>Editar designações e consultar versões</small></span>
                <b>→</b>
              </Link>
              <Link href="/witnesses">
                <span><strong>Testemunhas</strong><small>Gerenciar pessoas de confiança</small></span>
                <b>→</b>
              </Link>
              <Link href="/cases">
                <span><strong>Processos sucessórios</strong><small>Acompanhar comunicações e etapas</small></span>
                <b>→</b>
              </Link>
              <Link href="/jurisdictions">
                <span><strong>Regras de jurisdição</strong><small>Consultar versões e requisitos aplicáveis</small></span>
                <b>→</b>
              </Link>
              <Link href="/audit">
                <span><strong>Trilha de auditoria</strong><small>Consultar eventos e integridade</small></span>
                <b>→</b>
              </Link>
              <Link href="/witness">
                <span><strong>Portal da testemunha</strong><small>Ver vínculos de testemunha desta conta</small></span>
                <b>→</b>
              </Link>
            </div>
          </article>
        </section>

        <section className="workspace-panel workspace-cases">
          <div className="workspace-panel-heading">
            <div>
              <span className="eyebrow">ACOMPANHAMENTO</span>
              <h2>Processos sucessórios recentes</h2>
            </div>
            <Link href="/cases">Ver todos</Link>
          </div>
          {recentCases.length === 0 ? (
            <div className="workspace-empty">
              <strong>Nenhum processo comunicado</strong>
              <p>Quando uma testemunha autorizada comunicar um possível falecimento, o processo aparecerá aqui para acompanhamento.</p>
            </div>
          ) : (
            <div className="workspace-case-list">
              {recentCases.map((item) => (
                <div className="workspace-case-row" key={item.id}>
                  <div>
                    <strong>Processo {item.id.slice(0, 8).toUpperCase()}</strong>
                    <span>{item._count.claims} reivindicação(ões) · {item.claims.length > 0 ? Math.min(...item.claims.map((claim) => claim._count.confirmations)) : 0} confirmação(ões) mínimas · {new Date(item.reportedAt).toLocaleDateString("pt-BR")}</span>
                  </div>
                  <b>{item.status}</b>
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="workspace-notice">
          <strong>Ambiente de desenvolvimento.</strong>
          <span>Aurora e Boreal são jurisdições fictícias. Identidade, documentos, regras legais e transferências ainda exigem integrações e revisão especializada. Não cadastre dados reais.</span>
        </div>
        <footer className="workspace-footer">© 2026 LEGADO · Digital Succession Registry</footer>
      </div>
    </main>
  );
}
