import Link from "next/link";
import type { ClaimStatus } from "@prisma/client";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { signOutAction } from "../auth/actions";
import { getBeneficiaryClaimPresentation } from "@/lib/domain/beneficiary-portal";
import { isBeneficiaryAccountLinkActive } from "@/lib/domain/beneficiary-account-link";
import { ClaimContactRequest } from "./ClaimContactRequest";
import { ClaimChallengeForm } from "./ClaimChallengeForm";
import { ClaimIdentityLink } from "./ClaimIdentityLink";
import { ClaimEvidenceUpload } from "./ClaimEvidenceUpload";
import { ClaimEvidenceStatus } from "./ClaimEvidenceStatus";
import { ClaimVerificationStatusPanel } from "./ClaimVerificationStatusPanel";
import { isPrivateEvidenceStorageConfigured } from "@/lib/storage/vercel-blob";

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
  const evidenceStorageReady = isPrivateEvidenceStorageConfigured();
  type PortalClaimRow = {
    id: string;
    percentage: string;
    status: ClaimStatus;
    contestationDeadline: Date | null;
    beneficiaryFullName: string;
    beneficiaryJurisdiction: "AURORA" | "BOREAL";
    caseId: string;
    reportedAt: Date;
    structureName: string;
    structureJurisdiction: "AURORA" | "BOREAL";
    accountLinkStatus: string | null;
  };

  const [claims, holderProfile] = await Promise.all([
    prisma.$queryRaw<PortalClaimRow[]>`SELECT
      bc.id AS "id",
      bc.percentage::text AS "percentage",
      bc.status::text AS "status",
      bc."contestationDeadline" AS "contestationDeadline",
      b."fullName" AS "beneficiaryFullName",
      b.jurisdiction::text AS "beneficiaryJurisdiction",
      (
        SELECT bal.status::text
        FROM "BeneficiaryAccountLink" bal
        WHERE bal."userId" = ${user.id}
          AND bal."beneficiaryId" = b.id
        LIMIT 1
      ) AS "accountLinkStatus",
      sc.id AS "caseId",
      sc."reportedAt" AS "reportedAt",
      h."structureName" AS "structureName",
      h.jurisdiction::text AS "structureJurisdiction"
    FROM "BeneficiaryClaim" bc
    INNER JOIN "SuccessionCase" sc ON sc.id = bc."caseId"
    INNER JOIN "Holder" h ON h.id = sc."holderId"
    INNER JOIN "Beneficiary" b ON b.id = bc."beneficiaryId"
    INNER JOIN "BeneficiaryAllocation" ba
      ON ba."beneficiaryId" = b.id
      AND ba."designationVersionId" = sc."designationVersionId"
    WHERE LOWER(COALESCE(NULLIF(ba.instructions #>> '{identitySnapshot,email}', ''), b.email)) = ${user.email}
      AND bc.status::text <> 'CLOSED'
      AND sc.status <> 'CLOSED'
    ORDER BY bc."createdAt" DESC`,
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
              <strong>
                {claims.every((claim) => isBeneficiaryAccountLinkActive(claim.accountLinkStatus))
                  ? `${claims.length} processo(s) vinculado(s)`
                  : "Há registros que exigem associação da conta"}
              </strong>
              <span>Os detalhes só são exibidos depois que a associação da conta é confirmada.</span>
            </div>
            {claims.map((claim) => {
              const presentation = getBeneficiaryClaimPresentation(claim.status);
              const accountLinked = isBeneficiaryAccountLinkActive(claim.accountLinkStatus);
              return (
                <article className="beneficiary-claim-card" key={claim.id}>
                  {accountLinked ? (
                    <>
                      <div className="beneficiary-claim-head">
                        <div>
                          <span className="eyebrow">PROCESSO {claim.caseId.slice(0, 8).toUpperCase()}</span>
                          <h2>{claim.structureName}</h2>
                          <p>{claim.structureJurisdiction} · Participação registrada: {claim.percentage.toString()}%</p>
                        </div>
                        <span className="beneficiary-claim-status">{presentation.label}</span>
                      </div>
                      <div className="beneficiary-claim-meta">
                        <span>Comunicação registrada</span>
                        <strong>{claim.reportedAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}</strong>
                        <span>Sua jurisdição cadastrada</span>
                        <strong>{claim.beneficiaryJurisdiction}</strong>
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
                      <ClaimIdentityLink claimId={claim.id} initialStatus={claim.accountLinkStatus} />
                      <ClaimContactRequest claimId={claim.id} initialStatus={claim.status} />
                      <ClaimEvidenceUpload
                        claimId={claim.id}
                        claimStatus={claim.status}
                        storageReady={evidenceStorageReady}
                      />
                      <ClaimEvidenceStatus claimId={claim.id} />
                      <ClaimVerificationStatusPanel claimId={claim.id} />
                      <ClaimChallengeForm
                        claimId={claim.id}
                        initialStatus={claim.status}
                        deadline={claim.contestationDeadline?.toISOString() ?? null}
                      />
                    </>
                  ) : (
                    <>
                      <div className="beneficiary-next-step">
                        <strong>Associação necessária</strong>
                        <p>Uma comunicação está vinculada ao e-mail confirmado da sua conta. Para proteger os detalhes do processo e habilitar as próximas ações, associe sua conta ao registro.</p>
                      </div>
                      <ClaimIdentityLink claimId={claim.id} initialStatus={claim.accountLinkStatus} />
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <section className="beneficiary-portal-limits">
          <strong>O que ainda não está habilitado</strong>
          <p>Este protótipo permite associar uma conta ao registro por e-mail confirmado. O envio de documentos só é habilitado quando um Blob privado estiver conectado; os arquivos permanecem em quarentena até a varredura antimalware. O envio não comprova identidade civil, parentesco ou representação legal.</p>
          <p>O protótipo não realiza reconhecimento facial, não valida certidões, não emite parecer jurídico e não transfere ativos. A escolha entre portabilidade e resgate só poderá ser disponibilizada após as verificações documentais, jurídicas e humanas.</p>
          <p>Beneficiários menores ou pessoas representadas precisam de procedimento próprio de comprovação do responsável legal; não crie uma conta em nome de outra pessoa para contornar essa etapa.</p>
        </section>

        <div className="beneficiary-portal-footer">
          <Link href="/access">Alternar contexto de acesso</Link>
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
