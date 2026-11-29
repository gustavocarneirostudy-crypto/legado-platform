"use client";

import { useState, type FormEvent } from "react";
import { submitBeneficiaryChallengeAction } from "./actions";

type Props = {
  claimId: string;
  initialStatus: string;
  deadline: string | null;
};

const categories = [
  { value: "IDENTITY", label: "Divergência de identidade" },
  { value: "RELATIONSHIP", label: "Divergência de vínculo ou parentesco" },
  { value: "LEGAL_REPRESENTATION", label: "Representação legal ou tutela" },
  { value: "DOCUMENT", label: "Divergência documental" },
  { value: "OTHER", label: "Outra divergência relevante" },
] as const;

export function ClaimChallengeForm({ claimId, initialStatus, deadline }: Props) {
  const [status, setStatus] = useState(initialStatus);
  const [category, setCategory] = useState<(typeof categories)[number]["value"]>("OTHER");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  if (status !== "CONTESTATION_WINDOW") return null;

  const deadlineTime = deadline ? new Date(deadline).getTime() : Number.NaN;
  if (!Number.isFinite(deadlineTime) || deadlineTime <= Date.now()) {
    return (
      <p className="beneficiary-challenge-note" role="status">
        O prazo de contestação não está aberto neste momento. Consulte a estrutura por um canal oficial.
      </p>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    try {
      const result = await submitBeneficiaryChallengeAction({ claimId, category, reason });
      setMessage(result.message);
      if (result.ok && result.status) setStatus(result.status);
    } catch {
      setMessage("Não foi possível registrar a contestação agora. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="beneficiary-challenge-form" onSubmit={submit}>
      <div>
        <strong>Há alguma divergência neste processo?</strong>
        <p>Você pode registrar uma contestação durante o prazo indicado. A reivindicação será suspensa para revisão humana, sem decisão automática sobre direitos.</p>
      </div>
      <label>
        <span>Motivo da contestação</span>
        <select value={category} onChange={(event) => setCategory(event.target.value as typeof category)} disabled={pending}>
          {categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label>
        <span>Explique objetivamente a divergência</span>
        <textarea
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={30}
          maxLength={1000}
          rows={4}
          required
          disabled={pending}
          placeholder="Descreva o que precisa ser revisto, sem incluir CPF, números de documentos, dados bancários ou informações sensíveis."
        />
        <small>{reason.trim().length}/1000 caracteres · mínimo de 30</small>
      </label>
      <button className="secondary-action" type="submit" disabled={pending || reason.trim().length < 30}>
        {pending ? "Registrando..." : "Registrar contestação"}
      </button>
      {message && <p className="beneficiary-challenge-message" role="status" aria-live="polite">{message}</p>}
    </form>
  );
}
