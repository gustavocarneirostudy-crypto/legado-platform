import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { signOutAction } from "../auth/actions";

export const dynamic = "force-dynamic";

function describeStatus(status: string) {
  const labels: Record<string, string> = {
    REPORTED: "Comunicação recebida",
    CONTACT_PENDING: "Contato pendente",
    DOCUMENTS_PENDING: "Documentos pendentes",
    IDENTITY_REVIEW: "Verificação de identidade",
    CONFIRMATION_PENDING: "Confirmações pendentes",
    CONTESTATION_WINDOW: "Janela de contestação",
    SUSPENDED: "Suspenso por contestação",
    HUMAN_REVIEW: "Revisão humana",
    COMPLIANCE_REVIEW: "Análise de conformidade",
    NEEDS_DOCUMENTS: "Documentação complementar",
    APPROVED: "Aprovado para escolha",
    REJECTED: "Rejeitado",
    AWAITING_CHOICE: "Aguardando escolha",
    EXECUTION_PENDING: "Execução pendente",
    EXECUTED: "Executado",
    CLOSED: "Encerrado",
  };
  return labels[status] ?? status;
}

export default async function CasesPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const user = await ensureAppUser(session.user);
  const holder = await prisma.holder.findUnique({ where: { userId: user.id } });
  if (!holder) redirect("/setup");

  const cases = await prisma.successionCase.findMany({
    where: { holderId: holder.id },
    orderBy: { reportedAt: "desc" },
    include: {
      _count: { select: { claims: true, auditEvents: true } },
      claims: {
        select: {
          status: true,
          _count: { select: { confirmations: true } },
          challenges: {
            where: { status: "OPEN" },
            select: { id: true },
          },
        },
      },
      designationVersion: { select: { version: true } },
    },
  });

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">ACOMPANHAMENTO SUCESSÓRIO</span>
          <h1>Processos</h1>
          <p>Estrutura: {holder.structureName}. Consulte comunicações e etapas registradas.</p>
        </div>
        {cases.length === 0 ? (
          <section className="designation-current">
            <span className="eyebrow">SEM PROCESSOS</span>
            <h2>Nenhuma comunicação recebida</h2>
            <p className="workspace-muted">Quando uma testemunha ativa comunicar um possível falecimento, o registro aparecerá aqui. A comunicação não substitui a prova documental.</p>
          </section>
        ) : (
          <div className="beneficiary-manager">
            {cases.map((item) => (
              <article className="designation-current" key={item.id}>
                <div className="designation-current-head">
                  <div>
                    <span className="eyebrow">PROCESSO {item.id.slice(0, 8).toUpperCase()}</span>
                    <h2>{item.claims.some((claim) => claim.status === "SUSPENDED") ? "Contestação recebida — revisão pendente" : describeStatus(item.status)}</h2>
                  </div>
                  <span className="designation-status">{item.status === "CLOSED" ? "Encerrado" : "Em andamento"}</span>
                </div>
                <div className="workspace-case-metadata">
                  <span>Confirmações independentes mínimas: {item.claims.length > 0 ? Math.min(...item.claims.map((claim) => claim._count.confirmations)) : 0}</span>
                  <span>Comunicado em {new Date(item.reportedAt).toLocaleString("pt-BR")}</span>
                  <span>Designação versão {item.designationVersion.version}</span>
                  <span>{item._count.claims} beneficiário(s) no processo</span>
                  <span>{item.claims.filter((claim) => claim.status === "SUSPENDED").length} reivindicação(ões) suspensa(s)</span>
                  <span>{item.claims.reduce((total, claim) => total + claim.challenges.length, 0)} contestação(ões) aberta(s)</span>
                  <span>{item._count.auditEvents} evento(s) de auditoria vinculados</span>
                </div>
              </article>
            ))}
          </div>
        )}
        <p className="auth-footer"><Link href="/">Voltar ao painel</Link></p>
        <p className="auth-note">A comunicação não comprova o falecimento. Certidão, identidade, vínculo, confirmações independentes, contestação e revisão humana ainda são etapas necessárias.</p>
      </section>
    </main>
  );
}
