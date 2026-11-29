import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { ensureAppUser } from "@/lib/auth/current-user";
import { prisma } from "@/lib/prisma";
import { signOutAction } from "../../auth/actions";
import { isPrivateEvidenceStorageConfigured } from "@/lib/storage/vercel-blob";
import { ReviewEvidenceActions } from "./ReviewEvidenceActions";

export const dynamic = "force-dynamic";

const evidenceTypeLabels: Record<string, string> = {
  DEATH_CERTIFICATE: "Certidão de óbito",
  IDENTITY_DOCUMENT: "Documento de identidade",
  RELATIONSHIP_PROOF: "Comprovação de vínculo familiar",
  GUARDIAN_PROOF: "Comprovação de representação legal",
  OTHER: "Outro documento",
};

export default async function EvidenceReviewPage() {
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

  const [evidence, storageReady] = await Promise.all([
    prisma.evidence.findMany({
      where: { status: "PENDING_REVIEW", scanStatus: "CLEAN", storageProvider: "VERCEL_BLOB" },
      orderBy: { createdAt: "asc" },
      take: 50,
      select: {
        id: true,
        type: true,
        contentType: true,
        sizeBytes: true,
        createdAt: true,
        claim: {
          select: {
            id: true,
            percentage: true,
            status: true,
            beneficiary: { select: { fullName: true, jurisdiction: true } },
            case: {
              select: {
                id: true,
                holder: { select: { structureName: true, jurisdiction: true } },
              },
            },
          },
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
          <h1>Revisão documental</h1>
          <p>Esta fila exibe somente arquivos com varredura antimalware limpa. A revisão aqui avalia legibilidade e tipo do documento, não reconhece identidade civil, parentesco ou direito sucessório.</p>
        </div>

        {!storageReady && (
          <section className="evidence-upload-panel evidence-upload-disabled">
            <strong>Armazenamento privado não conectado</strong>
            <p>A visualização protegida de documentos está indisponível até que o Blob privado seja conectado ao projeto LEGADO correto.</p>
          </section>
        )}

        {evidence.length === 0 ? (
          <section className="beneficiary-empty">
            <span className="eyebrow">FILA DOCUMENTAL VAZIA</span>
            <h2>Nenhum documento aguarda revisão</h2>
            <p>Arquivos enviados permanecem em quarentena até um scanner antimalware real reportar resultado limpo. O scanner externo ainda não está conectado.</p>
          </section>
        ) : (
          <div className="review-queue">
            {evidence.map((item) => (
              <article className="review-claim-card evidence-review-card" key={item.id}>
                <div className="review-claim-heading">
                  <div>
                    <span className="eyebrow">PROCESSO {item.claim.case.id.slice(0, 8).toUpperCase()} · DOCUMENTO {item.id.slice(0, 8).toUpperCase()}</span>
                    <h2>{item.claim.case.holder.structureName}</h2>
                    <p>{item.claim.case.holder.jurisdiction} · Beneficiário: {item.claim.beneficiary.fullName} · {item.claim.beneficiary.jurisdiction}</p>
                  </div>
                  <span className="beneficiary-claim-status">Scan limpo · Revisão pendente</span>
                </div>
                <div className="review-claim-meta">
                  <span>Tipo de documento</span>
                  <strong>{evidenceTypeLabels[item.type] ?? "Documento"}</strong>
                  <span>Formato e tamanho</span>
                  <strong>{item.contentType ?? "Desconhecido"} · {((item.sizeBytes ?? 0) / (1024 * 1024)).toFixed(2)} MB</strong>
                  <span>Recebido em</span>
                  <strong>{item.createdAt.toLocaleString("pt-BR")}</strong>
                  <span>Participação cadastrada</span>
                  <strong>{item.claim.percentage.toString()}%</strong>
                </div>
                <div className="evidence-review-preview">
                  {storageReady ? (
                    <a
                      className="beneficiary-secondary-link"
                      href={"/api/evidence/" + encodeURIComponent(item.id) + "/content"}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir documento protegido
                    </a>
                  ) : (
                    <span>Pré-visualização indisponível até configurar o armazenamento.</span>
                  )}
                </div>
                <ReviewEvidenceActions evidenceId={item.id} />
              </article>
            ))}
          </div>
        )}

        <div className="beneficiary-portal-footer">
          <Link href="/review/verification">Pré-análise de identidade e vínculos</Link>
          <Link href="/review">Voltar à revisão humana</Link>
          <Link href="/cases">Consultar processos</Link>
          <Link href="/">Voltar ao painel</Link>
          <form action={signOutAction}>
            <button className="workspace-signout" type="submit">Sair</button>
          </form>
        </div>
        <p className="auth-note">A aprovação documental apenas encaminha o arquivo para uma etapa posterior. Não altera o estado de identidade do beneficiário, não reconhece parentesco, não substitui parecer jurídico e não autoriza transferência.</p>
      </section>
    </main>
  );
}
