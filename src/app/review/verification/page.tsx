import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { signOutAction } from "../../auth/actions";
import { ClaimVerificationActions } from "./ClaimVerificationActions";
import { isPrivateEvidenceStorageConfigured } from "@/lib/storage/vercel-blob";

export const dynamic = "force-dynamic";

const acceptedEvidenceWhere = {
  status: "VERIFIED" as const,
  scanStatus: "CLEAN" as const,
  storageProvider: "VERCEL_BLOB" as const,
};

const evidenceTypeLabels: Record<string, string> = {
  IDENTITY_DOCUMENT: "Documento de identidade",
  RELATIONSHIP_PROOF: "Comprovação de vínculo familiar",
  GUARDIAN_PROOF: "Comprovação de representação legal",
  DEATH_CERTIFICATE: "Certidão de óbito",
  OTHER: "Outro documento",
};

export default async function ClaimVerificationPage() {
  const { data: session } = await auth.getSession();
  if (!session?.user) redirect("/auth/sign-in");

  const sessionUser = session.user as typeof session.user & { emailVerified?: boolean };
  if (sessionUser.emailVerified !== true) redirect("/auth/verify-email");

  const user = await ensureAppUser(session.user);
  if (user.role !== "ANALYST") {
    return (
      <main className="auth-shell">
        <section className="auth-card auth-card-wide review-page-card">
          <div className="auth-brand"><span className="auth-brand-mark">L</span><span>LEGADO</span></div>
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

  const [claims, storageReady] = await Promise.all([
    prisma.beneficiaryClaim.findMany({
      where: {
        status: { in: ["CONTACT_PENDING", "DOCUMENTS_PENDING", "IDENTITY_REVIEW", "NEEDS_DOCUMENTS"] },
        case: { status: { not: "CLOSED" } },
        evidence: { some: acceptedEvidenceWhere },
        challenges: { none: { status: "OPEN" } },
      },
      orderBy: { updatedAt: "asc" },
      take: 50,
      select: {
        id: true,
        status: true,
        percentage: true,
        updatedAt: true,
        beneficiary: { select: { fullName: true, jurisdiction: true } },
        case: {
          select: {
            id: true,
            holder: { select: { structureName: true, jurisdiction: true } },
          },
        },
        evidence: {
          where: acceptedEvidenceWhere,
          orderBy: { createdAt: "asc" },
          select: { id: true, type: true, contentType: true, sizeBytes: true, createdAt: true },
        },
        verificationChecks: {
          select: { type: true, status: true, reviewCode: true, reviewedAt: true },
        },
      },
    }),
    Promise.resolve(isPrivateEvidenceStorageConfigured()),
  ]);

  return (
    <main className="auth-shell">
      <section className="auth-card auth-card-wide review-page-card">
        <div className="auth-brand"><span className="auth-brand-mark">L</span><span>LEGADO</span></div>
        <div className="auth-heading">
          <span className="eyebrow">PAINEL OPERACIONAL · ANALISTA</span>
          <h1>Pré-análise de identidade e vínculos</h1>
          <p>Organize os documentos já aceitos por categoria e registre se o pacote está pronto para avaliação especializada. Esta tela não verifica identidade civil, parentesco, tutela ou direito sucessório.</p>
        </div>

        {!storageReady && (
          <section className="evidence-upload-panel evidence-upload-disabled">
            <strong>Armazenamento privado não conectado</strong>
            <p>A abertura de documentos depende do Blob privado no projeto LEGADO correto. Nenhum arquivo é exposto por URL pública.</p>
          </section>
        )}

        {claims.length === 0 ? (
          <section className="beneficiary-empty">
            <span className="eyebrow">FILA VAZIA</span>
            <h2>Nenhum pacote documental aguarda pré-análise</h2>
            <p>Um pacote aparece aqui depois que o scanner real reporta resultado limpo e um analista aceita a legibilidade e o tipo dos documentos.</p>
          </section>
        ) : (
          <div className="review-queue">
            {claims.map((claim) => {
              const availableEvidenceTypes = [...new Set(claim.evidence.map((item) => item.type))];
              return (
                <article className="review-claim-card" key={claim.id}>
                  <div className="review-claim-heading">
                    <div>
                      <span className="eyebrow">PROCESSO {claim.case.id.slice(0, 8).toUpperCase()} · REIVINDICAÇÃO {claim.id.slice(0, 8).toUpperCase()}</span>
                      <h2>{claim.case.holder.structureName}</h2>
                      <p>{claim.case.holder.jurisdiction} · Beneficiário: {claim.beneficiary.fullName} · {claim.beneficiary.jurisdiction}</p>
                    </div>
                    <span className="beneficiary-claim-status">{claim.status}</span>
                  </div>
                  <div className="review-claim-meta">
                    <span>Participação cadastrada</span>
                    <strong>{claim.percentage.toString()}%</strong>
                    <span>Última atualização</span>
                    <strong>{claim.updatedAt.toLocaleString("pt-BR")}</strong>
                    <span>Documentos aceitos</span>
                    <strong>{claim.evidence.length}</strong>
                  </div>
                  <div className="claim-verification-evidence">
                    <strong>Documentos disponíveis para conferência</strong>
                    {claim.evidence.map((item) => (
                      storageReady ? (
                        <a
                          key={item.id}
                          href={"/api/evidence/" + encodeURIComponent(item.id) + "/content"}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <span>{evidenceTypeLabels[item.type] ?? "Documento"} · {item.contentType ?? "Formato desconhecido"}</span>
                          <small>{item.createdAt.toLocaleString("pt-BR")} · {((item.sizeBytes ?? 0) / (1024 * 1024)).toFixed(2)} MB</small>
                        </a>
                      ) : (
                        <div key={item.id} className="claim-verification-evidence-disabled">
                          <span>{evidenceTypeLabels[item.type] ?? "Documento"} · {item.contentType ?? "Formato desconhecido"}</span>
                          <small>Visualização indisponível até conectar o Blob privado</small>
                        </div>
                      )
                    ))}
                  </div>
                  <ClaimVerificationActions
                    claimId={claim.id}
                    initialChecks={claim.verificationChecks.map((item) => ({ type: item.type, status: item.status }))}
                    availableEvidenceTypes={availableEvidenceTypes}
                  />
                </article>
              );
            })}
          </div>
        )}

        <div className="beneficiary-portal-footer">
          <Link href="/review/evidence">Fila documental</Link>
          <Link href="/review">Voltar à revisão humana</Link>
          <Link href="/cases">Consultar processos</Link>
          <form action={signOutAction}>
            <button className="workspace-signout" type="submit">Sair</button>
          </form>
        </div>
        <p className="auth-note">Pré-análise operacional. Um pacote pronto ainda depende de verificação por fornecedor de identidade e/ou profissional habilitado. Nenhuma decisão desta tela libera valores ou altera direitos.</p>
      </section>
    </main>
  );
}
