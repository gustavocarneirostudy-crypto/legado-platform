import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { jurisdictionRulesSchema } from "@/lib/domain/rule-schema";

export const dynamic = "force-dynamic";

function percent(value: number) {
  return `${(value * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

export default async function JurisdictionsPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");
  await ensureAppUser(session.user);

  const now = new Date();
  const versions = await prisma.ruleVersion.findMany({
    where: {
      effectiveAt: { lte: now },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: { jurisdiction: { select: { code: true, name: true } } },
    orderBy: [{ effectiveAt: "desc" }, { version: "desc" }],
  });

  const currentByJurisdiction = new Map<string, (typeof versions)[number]>();
  for (const version of versions) {
    if (!currentByJurisdiction.has(version.jurisdiction.code)) {
      currentByJurisdiction.set(version.jurisdiction.code, version);
    }
  }

  const cards = (["AURORA", "BOREAL"] as const).map((code) => {
    const version = currentByJurisdiction.get(code);
    if (!version) return { code, name: code, available: false as const, reason: "Nenhuma versão vigente." };
    const parsed = jurisdictionRulesSchema.safeParse(version.rules);
    if (!parsed.success) return { code, name: version.jurisdiction.name, available: false as const, reason: "Configuração inválida." };
    return {
      code,
      name: version.jurisdiction.name,
      available: true as const,
      version: version.version,
      effectiveAt: version.effectiveAt,
      expiresAt: version.expiresAt,
      rules: parsed.data,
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
          <span className="eyebrow">MOTOR DE REGRAS VERSIONADAS</span>
          <h1>Jurisdições</h1>
          <p>O LEGADO seleciona a versão vigente da jurisdição da estrutura e a versão vigente da jurisdição do beneficiário. Quando ambas se aplicam, os requisitos mais restritivos são considerados.</p>
        </div>

        <div className="rule-grid">
          {cards.map((card) => (
            <article className="rule-card" key={card.code}>
              <div className="designation-current-head">
                <div>
                  <span className="eyebrow">JURISDIÇÃO DEMONSTRATIVA</span>
                  <h2>{card.name}</h2>
                </div>
                <span className={card.available ? "designation-status" : "audit-invalid"}>
                  {card.available ? "Vigente" : "Indisponível"}
                </span>
              </div>
              {card.available ? (
                <>
                  <div className="rule-version">Versão {card.version}</div>
                  <div className="rule-list">
                    <div><span>Confirmações independentes</span><strong>{card.rules.confirmations}</strong></div>
                    <div><span>Testemunhas de confiança recomendadas</span><strong>{card.rules.trustedWitnessPool}</strong></div>
                    <div><span>Janela de contestação</span><strong>{card.rules.contestationDays} dias</strong></div>
                    <div><span>Revisão humana</span><strong>{card.rules.analystReviewRequired ? "Obrigatória" : "Conforme o caso"}</strong></div>
                    <div><span>Custódia para menores</span><strong>{card.rules.minorsRequireCustody ? "Exigida" : "Não definida"}</strong></div>
                    <div><span>Custodiante para não residentes</span><strong>{card.rules.nonResidentCustodian ? "Exigido" : "Não exigido"}</strong></div>
                    <div><span>Recebimento direto por adulto</span><strong>{card.rules.directAdultReceipt ? "Permitido na simulação" : "Não permitido"}</strong></div>
                  </div>
                  {card.rules.rescuePenalty && (
                    <div className="rule-penalties">
                      <strong>Penalidade fictícia de resgate</strong>
                      {card.rules.rescuePenalty.tiers.map((tier) => (
                        <div className="rule-tier" key={tier.minMonths}>
                          <span>{tier.minMonths}+ meses{tier.maxMonthsExclusive ? ` até ${tier.maxMonthsExclusive - 1}` : ""}</span>
                          <b>{percent(tier.rate)}</b>
                        </div>
                      ))}
                      <div className="rule-tier"><span>Após vencimento</span><b>{percent(card.rules.rescuePenalty.maturedRate)}</b></div>
                    </div>
                  )}
                  <p className="rule-effective">Vigente desde {new Date(card.effectiveAt).toLocaleDateString("pt-BR")}{card.expiresAt ? ` · expira em ${new Date(card.expiresAt).toLocaleDateString("pt-BR")}` : " · sem expiração definida"}</p>
                </>
              ) : (
                <p className="workspace-muted">{card.reason}</p>
              )}
            </article>
          ))}
        </div>
        <div className="workspace-notice">
          <strong>Importante: Aurora e Boreal são fictícias.</strong>
          <span>Essas configurações demonstram como o motor usa regras versionadas. Não representam leis, prazos, impostos ou produtos financeiros reais.</span>
        </div>
        <p className="auth-footer"><Link href="/">Voltar ao painel</Link></p>
      </section>
    </main>
  );
}
