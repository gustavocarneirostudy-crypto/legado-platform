import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { signOutAction } from "../auth/actions";
import { ReviewActions } from "./ReviewActions";

export const dynamic = "force-dynamic";

export default async function HumanReviewPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) redirect("/auth/verify-email");

  const user = await ensureAppUser(session.user);
  if (user.role !== "ANALYST") {
    return (
      <main className="auth-shell">
        <section className="auth-card auth-card-wide">
          <div className="auth-brand">
            <span className="auth-brand-mark">L</span>
            <span>LEGADO</span>
          </div>
          <div className="auth-heading">
            <span className="eyebrow">ACESSO RESTRITO</span>
            <h1>Área exclusiva para analistas</h1>
            <p>Esta conta não possui a função de analista autorizada. A permissão não pode ser solicitada nem ativada por esta página.</p>
          </div>
          <Link className="beneficiary-secondary-link" href="/">Voltar ao painel</Link>
          <form action={signOutAction} className="access-signout">
            <button className="workspace-signout" type="submit">Sair da conta</button>
          </form>
        </section>
      </main>
    );
  }

  const [claims, pendingEvidenceCount, pendingVerificationCount] = await Promise.all([prisma.beneficiaryClaim.findMany({
    where: {
      status: { in: ["SUSPENDED", "HUMAN_REVIEW"] },
      challenges: { some: { status: "OPEN" } },
    },
    orderBy: { updatedAt: "asc" },
    select: {
      id: true,
      status: true,
      percentage: true,
      updatedAt: true,
      beneficiary: {
        select: {
          fullName: true,
          jurisdiction: true,
        },
      },
      case: {
        select: {
          id: true,
          reportedAt: true,
          holder: {
            select: {
              structureName: true,
              jurisdiction: true,
            },
          },
        },
      },
      challenges: {
        where: { status: "OPEN" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: {
          id: true,
          reason: true,
          createdAt: true,
        },
      },
      opinions: {
        where: { status: "IN_PROGRESS" },
        take: 1,
        select: { analystId: true },
      },
    },
  }), prisma.evidence.count({ where: { status: "PENDING_REVIEW", scanStatus: "CLEAN", storageProvider: "VERCEL_BLOB" } }), prisma.beneficiaryClaim.count({ where: { status: { in: ["CONTACT_PENDING", "DOCUMENTS_PENDING", "IDENTITY_REVIEW", "NEEDS_DOCUMENTS"] }, case: { status: { not: "CLOSED" } }, evidence: { some: { status: "VERIFIED", scanStatus: "CLEAN", storageProvider: "VERCEL_BLOB" } }, challenges: { none: { status: "OPEN" } } } })]);

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide review-page-card">
        <div className="auth-brand">
          <span className="auth-brand-mark">L</span>
          <span>LEGADO</span>
        </div>
        <div className="auth-heading">
          <span className="eyebrow">PAINEL OPERACIONAL · ANALISTA</span>
          <h1>Revisão humana</h1>
          <p>Analise contestações abertas, registre uma conclusão factual e encaminhe a reivindicação para conformidade. Nenhuma decisão desta tela autoriza transferência.</p>
        </div>

        <div className="review-module-links">
          <Link className="review-module-link" href="/review/verification">
            <span><strong>Pré-análise de identidade e vínculos</strong><small>Pacotes documentais aceitos que precisam de encaminhamento especializado</small></span>
            <b>{pendingVerificationCount}</b>
          </Link>
          <Link className="review-module-link" href="/review/evidence">
            <span><strong>Fila documental</strong><small>Documentos com varredura limpa aguardando inspeção humana</small></span>
            <b>{pendingEvidenceCount}</b>
          </Link>
        </div>

        {claims.length === 0 ? (
          <section className="beneficiary-empty">
            <span className="eyebrow">FILA VAZIA</span>
            <h2>Nenhuma contestação aguarda revisão</h2>
            <p>Quando uma reivindicação for suspensa por contestação durante a janela válida, ela aparecerá nesta fila.</p>
          </section>
        ) : (
          <div className="review-queue">
            {claims.map((claim) => {
              const challenge = claim.challenges[0];
              const assignedAnalystId = claim.opinions[0]?.analystId ?? null;
              const assignedToCurrentAnalyst = assignedAnalystId === user.id;
              return (
                <article className="review-claim-card" key={claim.id}>
                  <div className="review-claim-heading">
                    <div>
                      <span className="eyebrow">PROCESSO {claim.case.id.slice(0, 8).toUpperCase()} · REIVINDICAÇÃO {claim.id.slice(0, 8).toUpperCase()}</span>
                      <h2>{claim.case.holder.structureName}</h2>
                      <p>{claim.case.holder.jurisdiction} · {claim.percentage.toString()}% · Beneficiário: {claim.beneficiary.fullName}</p>
                    </div>
                    <span className="beneficiary-claim-status">{claim.status === "SUSPENDED" ? "Aguardando analista" : assignedToCurrentAnalyst ? "Atribuída a você" : "Em revisão"}</span>
                  </div>
                  <div className="review-claim-meta">
                    <span>Contestação registrada</span>
                    <strong>{challenge.createdAt.toLocaleString("pt-BR")}</strong>
                    <span>Última atualização</span>
                    <strong>{claim.updatedAt.toLocaleString("pt-BR")}</strong>
                    <span>Jurisdição do beneficiário</span>
                    <strong>{claim.beneficiary.jurisdiction}</strong>
                  </div>
                  <div className="review-challenge-reason">
                    <strong>Relato recebido</strong>
                    <p>{challenge.reason}</p>
                  </div>
                  <ReviewActions
                    claimId={claim.id}
                    initialStatus={claim.status}
                    assignedToCurrentAnalyst={assignedToCurrentAnalyst}
                  />
                </article>
              );
            })}
          </div>
        )}

        <div className="beneficiary-portal-footer">
          <Link href="/review/verification">Pré-análise de identidade e vínculos</Link>
          <Link href="/review/evidence">Revisão documental</Link>
          <Link href="/cases">Consultar processos</Link>
          <Link href="/">Voltar ao painel</Link>
          <form action={signOutAction}>
            <button className="workspace-signout" type="submit">Sair</button>
          </form>
        </div>
        <p className="auth-note">Revisão factual demonstrativa. Aurora e Boreal são jurisdições fictícias. A conclusão apenas encaminha o caso para análise de conformidade; não reconhece parentesco, não substitui parecer jurídico e não movimenta ativos.</p>
      </section>
    </main>
  );
}
