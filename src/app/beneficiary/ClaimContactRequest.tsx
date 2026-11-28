"use client";

import { useState } from "react";
import { startBeneficiaryContactAction } from "./actions";

type Props = {
  claimId: string;
  initialStatus: string;
};

export function ClaimContactRequest({ claimId, initialStatus }: Props) {
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function requestContact() {
    setPending(true);
    setMessage("");
    try {
      const result = await startBeneficiaryContactAction(claimId);
      if (result.ok && result.status) setStatus(result.status);
      setMessage(result.message);
    } catch {
      setMessage("Não foi possível registrar a solicitação agora. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  if (status !== "REPORTED" && status !== "CONTACT_PENDING") return null;

  return (
    <div className="beneficiary-contact-action">
      {status === "REPORTED" ? (
        <button className="secondary-action" type="button" onClick={requestContact} disabled={pending}>
          {pending ? "Registrando..." : "Solicitar contato seguro"}
        </button>
      ) : (
        <span className="beneficiary-contact-confirmed">Solicitação de contato registrada</span>
      )}
      {message && <p className="beneficiary-contact-message" role="status" aria-live="polite">{message}</p>}
    </div>
  );
}
