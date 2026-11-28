import Link from "next/link";
import { ClaimStatus } from "@prisma/client";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { signOutAction } from "../auth/actions";
import { getBeneficiaryClaimPresentation } from "@/lib/domain/beneficiary-portal";

export const dynamic = "force-dynamic";

function Brand() {
  return (
    <div className="auth-brand">
      <span className="auth-brand-mark">L</span>
      <span>LEGADO</span>
    </div>
  );
}

export default async function BeneficiaryPortalPage() {
  const { data: session } = await auth.getSession();

  if (!session?.user) {
    return (
      <main className="auth-shell">
        <section className="auth-card auth-card-wide">
          <Brand />
          <div className="auth-heading">
            <span className="eyebrow">PORTAL DO BENEFICIÁRIO</span>
            <h1>Consulte uma comunicação sucessória</h1>
            <p>Entre com o mesmo endereço de e-mail informado à estrutura ou usado para receber a comunicação oficial.</p>
          </div>
          <div className="beneficiary-portal-entry">
            <Link className="auth-button" href="/auth/sign-in">Entrar na minha conta</Link>
            <Link className="beneficiary-secondary-link" href="/auth/sign-up">Ainda não tenho conta</Link>
          </div>
          <p className="auth-note">O LEGADO não oferece busca pública por nome, CPF ou patrimônio. A consulta exige uma conta autenticada e e-mail confirmado.</p>
        </section>
      </main>
    );
  }

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) {
    return (
      <main className="auth-shell">
        <section className="auth-card auth-card-wide">
          <Brand />
          <div className="auth-heading">
            <span className="eyebrow">CONFIRMAÇÃO NECESSÁRIA</span>
            <h1>Confirme seu endereço de e-mail</h1>
            <p>Para proteger informações sucessórias, o portal só consulta reivindicações após a confirmação do endereço de e-mail.</p>
          </div>
          <Link className="auth-button beneficiary-entry-button" href="/auth/verify-email">Confirmar e-mail</Link>
        </section>
      </main>
    );
  }

  const user = await ensureAppUser(session.user);
  const [claims, holderProfile] = await Promise.all([
    prisma.beneficiaryClaim.findMany({
      where: {
        beneficiary: { email: user.email },
        status: { not: ClaimStatus.CLOSED },
        case: { status: { not: "CLOSED" } },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        percentage: true,
        status: true,
        contestationDeadline: true,
        createdAt: true,
        beneficiary: {
          select: { fullName: true, jurisdiction: true },
        },
        case: {
          select: {
            id: true,
            status: true,
            reportedAt: true,
            holder: {
              select: { structureName: true, jurisdiction: true },
            },
          },
        },
      },
    }),
    prisma.holder.findUnique({
      where: { userId: user.id },
      select: { id: true },
    }),
  ]);

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide beneficiary-portal-card">
        <Brand />
        <div className="auth-heading">
          <span className="eyebrow">ÁREA RESTRITA · E-MAIL CONFIRMADO</span>
          <h1>Portal do beneficiário</h1>
          <p>Olá, {user.name}. Aqui aparecem apenas reivindicações abertas vinculadas ao e-mail confirmado da sua conta.</p>
        </div>

        {claims.length === 0 ? (
          <section className="beneficiary-empty">
            <span className="eyebrow">NENHUMA REIVINDICAÇÃO LOCALIZADA</span>
            <h2>Não há processo ativo vinculado a este e-mail</h2>
            <p>Isso não confirma nem afasta eventual direito sucessório. O portal só exibe processos já comunicados e associados ao endereço de e-mail cadastrado.</p>
            <p>Se você recebeu uma carta, ligação ou aviso de um assessor, confirme a autenticidade diretamente com a instituição por um canal oficial obtido independentemente. Se não sabia do investimento, solicite à instituição que verifique a existência de uma comunicação sucessória em seu nome.</p>
            <p>Não envie documentos pessoais por e-mail comum, aplicativos de mensagem ou links recebidos sem validação.</p>
          </section>
        ) : (
          <div className="beneficiary-claim-list">
            <div className="beneficiary-list-intro">
              <strong>{claims.length} processo(s) vinculado(s)</strong>
              <span>Os dados patrimoniais completos e documentos de terceiros não são exibidos nesta etapa.</span>
            </div>
            {claims.map((claim) => {
              const presentation = getBeneficiaryClaimPresentation(claim.status);
              return (
                <article className="beneficiary-claim-card" key={claim.id}>
                  <div className="beneficiary-claim-head">
                    <div>
                      <span className="eyebrow">PROCESSO {claim.case.id.slice(0, 8).toUpperCase()}</span>
                      <h2>{claim.case.holder.structureName}</h2>
                      <p>{claim.case.holder.jurisdiction} · Participação registrada: {claim.percentage.toString()}%</p>
                    </div>
                    <span className="beneficiary-claim-status">{presentation.label}</span>
                  </div>
                  <div className="beneficiary-claim-meta">
                    <span>Comunicação registrada</span>
                    <strong>{claim.case.reportedAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}</strong>
                    <span>Sua jurisdição cadastrada</span>
                    <strong>{claim.beneficiary.jurisdiction}</strong>
                    {claim.contestationDeadline && (
                      <>
                        <span>Prazo de contestação</span>
                        <strong>{claim.contestationDeadline.toLocaleDateString("pt-BR", { timeZone: "UTC" })}</strong>
                      </>
                    )}
                  </div>
                  <div className="beneficiary-next-step">
                    <strong>Próxima etapa</strong>
                    <p>{presentation.nextStep}</p>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <section className="beneficiary-portal-limits">
          <strong>O que ainda não está habilitado</strong>
          <p>Este protótipo não recebe documentos, não realiza reconhecimento facial, não valida certidões, não emite parecer jurídico e não transfere ativos. A escolha entre portabilidade e resgate só poderá ser disponibilizada após as verificações documentais, jurídicas e humanas.</p>
          <p>Beneficiários menores ou pessoas representadas precisam de procedimento próprio de comprovação do responsável legal; não crie uma conta em nome de outra pessoa para contornar essa etapa.</p>
        </section>

        <div className="beneficiary-portal-footer">
          {holderProfile ? <Link href="/">Voltar ao painel do titular</Link> : <span>Conta autenticada: {user.email}</span>}
          <form action={signOutAction}>
            <button className="workspace-signout" type="submit">Sair</button>
          </form>
        </div>
        <p className="auth-note">Ambiente demonstrativo. Aurora e Boreal são jurisdições fictícias. Nenhum dado exibido representa autorização para movimentação de ativos.</p>
      </section>
    </main>
  );
}
