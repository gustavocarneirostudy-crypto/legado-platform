"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { linkBeneficiaryAccountAction } from "./actions";

type Props = {
  claimId: string;
  initialStatus: string | null;
};

function describeStatus(status: string) {
  if (status === "IDENTITY_VERIFIED") {
    return "A verificação de identidade civil foi registrada por um fornecedor autorizado.";
  }
  if (status === "IDENTITY_PENDING") {
    return "Conta associada. A verificação de identidade civil ainda está pendente.";
  }
  return "Conta associada por e-mail confirmado. Identidade civil, parentesco e direito sucessório continuam pendentes.";
}

export function ClaimIdentityLink({ claimId, initialStatus }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function linkAccount() {
    setPending(true);
    setMessage("");
    try {
      const result = await linkBeneficiaryAccountAction(claimId);
      setMessage(result.message);
      if (result.ok && result.status) {
        setStatus(result.status);
        router.refresh();
      }
    } catch {
      setMessage("Não foi possível associar a conta agora. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="beneficiary-contact-action">
      <strong>Associação da conta</strong>
      {status === "REVOKED" ? (
        <p className="beneficiary-contact-message" role="status">
          Este vínculo foi revogado e não pode ser reativado pelo portal. Solicite uma revisão por um canal oficial.
        </p>
      ) : status ? (
        <p className="beneficiary-contact-confirmed">{describeStatus(status)}</p>
      ) : (
        <>
          <p>Associe esta conta ao registro usando o e-mail confirmado. Isso não substitui a verificação de identidade civil.</p>
          <button className="secondary-action" type="button" onClick={linkAccount} disabled={pending}>
            {pending ? "Associando..." : "Vincular minha conta a este registro"}
          </button>
        </>
      )}
      {message && <p className="beneficiary-contact-message" role="status" aria-live="polite">{message}</p>}
    </div>
  );
}
