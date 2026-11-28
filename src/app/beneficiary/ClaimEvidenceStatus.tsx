import { prisma } from "@/lib/prisma";
import { MAX_EVIDENCE_SCAN_ATTEMPTS } from "@/lib/domain/evidence-upload";

const typeLabels: Record<string, string> = {
  DEATH_CERTIFICATE: "Certidão de óbito",
  IDENTITY_DOCUMENT: "Documento de identidade",
  RELATIONSHIP_PROOF: "Comprovação de vínculo familiar",
  GUARDIAN_PROOF: "Comprovação de representação legal",
  OTHER: "Outro documento",
};

function getStatusLabel(status: string, scanStatus: string, scanAttempts: number): string {
  if (status === "QUARANTINED" && scanAttempts >= MAX_EVIDENCE_SCAN_ATTEMPTS) return "Verificação pendente de intervenção operacional";
  if (status === "QUARANTINED" && scanStatus === "PENDING") return "Em quarentena · aguardando varredura";
  if (status === "QUARANTINED" && scanStatus === "ERROR") return "Varredura com falha · aguardando nova tentativa";
  if (status === "PENDING_REVIEW" && scanStatus === "CLEAN") return "Varredura limpa · aguardando analista";
  if (status === "VERIFIED" && scanStatus === "CLEAN") return "Documento aceito para a próxima etapa";
  if (status === "REJECTED" && scanStatus === "INFECTED") return "Arquivo bloqueado por segurança";
  if (status === "REJECTED") return "Documento rejeitado · envie outro";
  return "Em análise";
}

type Props = { claimId: string };

export async function ClaimEvidenceStatus({ claimId }: Props) {
  const items = await prisma.evidence.findMany({
    where: { claimId },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: {
      id: true,
      type: true,
      status: true,
      scanStatus: true,
      scanAttempts: true,
      createdAt: true,
    },
  });

  if (items.length === 0) return null;

  return (
    <section className="claim-evidence-status">
      <div className="claim-evidence-status-heading">
        <strong>Documentos enviados</strong>
        <span>{items.length}/10</span>
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <div>
              <strong>{typeLabels[item.type] ?? "Documento"}</strong>
              <span>{item.createdAt.toLocaleString("pt-BR")}</span>
            </div>
            <small data-status={item.status}>{getStatusLabel(item.status, item.scanStatus, item.scanAttempts)}</small>
          </li>
        ))}
      </ul>
      <p>O aceite de um arquivo não comprova identidade civil, parentesco ou representação legal.</p>
    </section>
  );
}
