"use client";

import { useState } from "react";
import {
  EVIDENCE_REVIEW_CODES,
  type EvidenceReviewCode,
  type EvidenceReviewOutcome,
} from "@/lib/domain/evidence-upload";
import { reviewEvidenceAction } from "./actions";

const labels: Record<EvidenceReviewCode, string> = {
  ACCEPTED_FOR_IDENTITY_REVIEW: "Legível e do tipo esperado — encaminhar para verificação de identidade",
  UNREADABLE: "Documento ilegível",
  WRONG_DOCUMENT_TYPE: "Tipo de documento incorreto",
  INCOMPLETE: "Documento incompleto",
  OTHER_REJECTION: "Outro motivo de rejeição",
};

type Props = { evidenceId: string };

export function ReviewEvidenceActions({ evidenceId }: Props) {
  const [reviewCode, setReviewCode] = useState<EvidenceReviewCode>("ACCEPTED_FOR_IDENTITY_REVIEW");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(outcome: EvidenceReviewOutcome) {
    setPending(true);
    setMessage("");
    try {
      const result = await reviewEvidenceAction({ evidenceId, outcome, reviewCode });
      setMessage(result.message);
      if (result.ok) setDone(true);
    } catch {
      setMessage("Não foi possível registrar a revisão. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  const canApprove = reviewCode === "ACCEPTED_FOR_IDENTITY_REVIEW";
  const canReject = reviewCode !== "ACCEPTED_FOR_IDENTITY_REVIEW";

  return (
    <div className="review-action-panel evidence-review-actions">
      {done ? (
        <p className="review-action-success" role="status">{message}</p>
      ) : (
        <>
          <label>
            <span>Resultado da inspeção documental</span>
            <select
              value={reviewCode}
              onChange={(event) => setReviewCode(event.target.value as EvidenceReviewCode)}
              disabled={pending}
            >
              {EVIDENCE_REVIEW_CODES.map((code) => (
                <option key={code} value={code}>{labels[code]}</option>
              ))}
            </select>
          </label>
          <div className="evidence-review-buttons">
            <button
              className="secondary-action"
              type="button"
              onClick={() => submit("APPROVE")}
              disabled={pending || !canApprove}
            >
              {pending ? "Registrando..." : "Aceitar para próxima etapa"}
            </button>
            <button
              className="workspace-signout"
              type="button"
              onClick={() => submit("REJECT")}
              disabled={pending || !canReject}
            >
              Rejeitar documento
            </button>
          </div>
          <p className="auth-note">Aceitar significa apenas que o arquivo está legível e corresponde ao tipo informado. A identidade, o parentesco e a representação legal exigem verificações separadas.</p>
        </>
      )}
      {message && !done && <p className="review-action-message" role="status" aria-live="polite">{message}</p>}
    </div>
  );
}
