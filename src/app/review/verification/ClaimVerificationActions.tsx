"use client";

import { useState } from "react";
import {
  CLAIM_VERIFICATION_DESCRIPTIONS,
  CLAIM_VERIFICATION_LABELS,
  CLAIM_VERIFICATION_STATUS_LABELS,
  CLAIM_VERIFICATION_TYPES,
  getRequiredEvidenceType,
  type ClaimVerificationOutcome,
  type ClaimVerificationType,
} from "@/lib/domain/claim-verification";
import { recordClaimVerificationPrecheckAction } from "./actions";

type Check = { type: string; status: string };
type Props = {
  claimId: string;
  initialChecks: Check[];
  availableEvidenceTypes: string[];
};

const outcomeLabels: Record<ClaimVerificationOutcome, string> = {
  READY_FOR_SPECIALIST: "Pacote documental pronto para avaliação especializada",
  NEEDS_DOCUMENTS: "Solicitar documentação adicional",
  BLOCKED: "Bloquear e encaminhar para revisão especializada",
};

export function ClaimVerificationActions({
  claimId,
  initialChecks,
  availableEvidenceTypes,
}: Props) {
  const [outcomes, setOutcomes] = useState<Record<ClaimVerificationType, ClaimVerificationOutcome>>(() => {
    const current = new Map(initialChecks.map((item) => [item.type, item.status]));
    return Object.fromEntries(CLAIM_VERIFICATION_TYPES.map((type) => {
      const existing = current.get(type);
      const defaultOutcome = existing === "READY_FOR_SPECIALIST" ||
        existing === "NEEDS_DOCUMENTS" || existing === "BLOCKED"
        ? existing
        : availableEvidenceTypes.includes(getRequiredEvidenceType(type))
          ? "READY_FOR_SPECIALIST"
          : "NEEDS_DOCUMENTS";
      return [type, defaultOutcome];
    })) as Record<ClaimVerificationType, ClaimVerificationOutcome>;
  });
  const [pendingType, setPendingType] = useState<ClaimVerificationType | null>(null);
  const [messages, setMessages] = useState<Partial<Record<ClaimVerificationType, string>>>({});

  async function submit(type: ClaimVerificationType) {
    setPendingType(type);
    setMessages((current) => ({ ...current, [type]: "" }));
    try {
      const result = await recordClaimVerificationPrecheckAction({
        claimId,
        type,
        outcome: outcomes[type],
      });
      setMessages((current) => ({ ...current, [type]: result.message }));
    } catch {
      setMessages((current) => ({
        ...current,
        [type]: "Não foi possível registrar a pré-análise. Tente novamente.",
      }));
    } finally {
      setPendingType(null);
    }
  }

  return (
    <div className="claim-verification-actions">
      {CLAIM_VERIFICATION_TYPES.map((type) => {
        const current = initialChecks.find((item) => item.type === type)?.status ?? "NOT_STARTED";
        const evidenceType = getRequiredEvidenceType(type);
        const hasEvidence = availableEvidenceTypes.includes(evidenceType);
        return (
          <section className="claim-verification-check" key={type}>
            <div className="claim-verification-check-heading">
              <div>
                <strong>{CLAIM_VERIFICATION_LABELS[type]}</strong>
                <p>{CLAIM_VERIFICATION_DESCRIPTIONS[type]}</p>
              </div>
              <span>{CLAIM_VERIFICATION_STATUS_LABELS[current as keyof typeof CLAIM_VERIFICATION_STATUS_LABELS] ?? CLAIM_VERIFICATION_STATUS_LABELS.NOT_STARTED}</span>
            </div>
            <div className="claim-verification-check-meta">
              <small>{hasEvidence ? "Há documento aceito e com scan limpo para esta categoria." : "Ainda não há documento aceito para esta categoria."}</small>
            </div>
            <label>
              <span>Resultado da pré-análise</span>
              <select
                value={outcomes[type]}
                onChange={(event) => setOutcomes((value) => ({
                  ...value,
                  [type]: event.target.value as ClaimVerificationOutcome,
                }))}
                disabled={pendingType !== null}
              >
                {Object.entries(outcomeLabels).map(([value, label]) => (
                  <option value={value} key={value}>{label}</option>
                ))}
              </select>
            </label>
            <button
              className="secondary-action"
              type="button"
              onClick={() => submit(type)}
              disabled={pendingType !== null || (outcomes[type] === "READY_FOR_SPECIALIST" && !hasEvidence)}
            >
              {pendingType === type ? "Registrando..." : "Registrar pré-análise"}
            </button>
            {messages[type] && <p className="claim-verification-message" role="status" aria-live="polite">{messages[type]}</p>}
          </section>
        );
      })}
    </div>
  );
}
