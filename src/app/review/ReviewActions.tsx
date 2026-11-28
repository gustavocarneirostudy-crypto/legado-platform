"use client";

import { useState, type FormEvent } from "react";
import {
  completeClaimHumanReviewAction,
  startClaimHumanReviewAction,
} from "./actions";

type Props = {
  claimId: string;
  initialStatus: string;
  assignedToCurrentAnalyst: boolean;
};

export function ReviewActions({ claimId, initialStatus, assignedToCurrentAnalyst }: Props) {
  const [status, setStatus] = useState(initialStatus);
  const [assigned, setAssigned] = useState(assignedToCurrentAnalyst);
  const [outcome, setOutcome] = useState<"UPHELD" | "DISMISSED">("UPHELD");
  const [summary, setSummary] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function startReview() {
    setPending(true);
    setMessage("");
    try {
      const result = await startClaimHumanReviewAction(claimId);
      setMessage(result.message);
      if (result.ok && result.status) {
        setStatus(result.status);
        setAssigned(true);
      }
    } catch {
      setMessage("Não foi possível iniciar a revisão. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  async function completeReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const result = await completeClaimHumanReviewAction({ claimId, outcome, summary });
      setMessage(result.message);
      if (result.ok && result.status) setStatus(result.status);
    } catch {
      setMessage("Não foi possível concluir a revisão. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="review-action-panel">
      {status === "SUSPENDED" && (
        <button className="secondary-action" type="button" onClick={startReview} disabled={pending}>
          {pending ? "Atribuindo..." : "Assumir revisão humana"}
        </button>
      )}

      {status === "HUMAN_REVIEW" && assigned && (
        <form className="review-completion-form" onSubmit={completeReview}>
          <strong>Conclusão da revisão factual</strong>
          <p>Registre se a divergência foi confirmada ou não confirmada. Esta etapa não decide direitos sucessórios, não substitui parecer jurídico e não libera ativos.</p>
          <label>
            <span>Resultado da revisão</span>
            <select value={outcome} onChange={(event) => setOutcome(event.target.value as typeof outcome)} disabled={pending}>
              <option value="UPHELD">Divergência confirmada — encaminhar à conformidade</option>
              <option value="DISMISSED">Divergência não confirmada — encaminhar à conformidade</option>
            </select>
          </label>
          <label>
            <span>Resumo da análise</span>
            <textarea
              value={summary}
              onChange={(event) => setSummary(event.target.value)}
              minLength={30}
              maxLength={1000}
              rows={4}
              required
              disabled={pending}
              placeholder="Registre os pontos examinados e a justificativa factual, sem incluir CPF, números de documentos, dados bancários ou informações sensíveis."
            />
            <small>{summary.trim().length}/1000 caracteres · mínimo de 30</small>
          </label>
          <button className="secondary-action" type="submit" disabled={pending || summary.trim().length < 30}>
            {pending ? "Concluindo..." : "Concluir revisão e encaminhar"}
          </button>
        </form>
      )}

      {status === "HUMAN_REVIEW" && !assigned && (
        <p className="review-action-note">Esta revisão já está atribuída a outro analista. Você tem acesso de consulta, mas não pode alterar a conclusão.</p>
      )}

      {status === "COMPLIANCE_REVIEW" && (
        <p className="review-action-success">Revisão factual concluída. Reivindicação encaminhada para análise de conformidade.</p>
      )}

      {message && <p className="review-action-message" role="status" aria-live="polite">{message}</p>}
    </div>
  );
}
