import { prisma } from "@/lib/prisma";
import {
  CLAIM_VERIFICATION_LABELS,
  CLAIM_VERIFICATION_STATUS_LABELS,
  CLAIM_VERIFICATION_TYPES,
  type ClaimVerificationType,
} from "@/lib/domain/claim-verification";

type Props = { claimId: string };

export async function ClaimVerificationStatusPanel({ claimId }: Props) {
  const checks = await prisma.claimVerification.findMany({
    where: { claimId },
    select: { type: true, status: true },
  });
  const current = new Map(checks.map((item) => [item.type, item.status]));

  return (
    <section className="claim-verification-status">
      <div>
        <strong>Acompanhamento da documentação</strong>
        <p>Esta etapa acompanha a organização dos arquivos. Não representa validação de identidade, parentesco ou direito sucessório.</p>
      </div>
      <ul>
        {CLAIM_VERIFICATION_TYPES.map((type) => {
          const status = current.get(type as ClaimVerificationType) ?? "NOT_STARTED";
          return (
            <li key={type}>
              <strong>{CLAIM_VERIFICATION_LABELS[type]}</strong>
              <span>{CLAIM_VERIFICATION_STATUS_LABELS[status]}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
