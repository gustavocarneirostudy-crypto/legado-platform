"use client";

import { useState } from "react";

type Assignment = {
  witnessId: string;
  holderId: string;
  holderName: string;
  structureName: string;
  jurisdiction: "AURORA" | "BOREAL";
  activeCase: { id: string; status: string; reportedAt: string } | null;
};

export function WitnessPortal({ initialAssignments }: { initialAssignments: Assignment[] }) {
  const [assignments, setAssignments] = useState(initialAssignments);
  const [pendingHolderId, setPendingHolderId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function report(holderId: string) {
    if (!window.confirm("Confirmar a comunicação de um possível falecimento? Isso apenas inicia uma análise; não aprova sucessão nem autoriza transferência.")) return;
    setError("");
    setSuccess("");
    setPendingHolderId(holderId);
    try {
      const response = await fetch("/api/witness/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ holderId }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Não foi possível registrar a comunicação.");
        return;
      }
      setAssignments((previous) => previous.map((item) =>
        item.holderId === holderId
          ? {
              ...item,
              activeCase: {
                id: result.result.caseId,
                status: result.result.status,
                reportedAt: result.result.reportedAt,
              },
            }
          : item
      ));
      setSuccess("Comunicação registrada. O processo permanece pendente de documentos e verificações.");
    } catch {
      setError("Não foi possível conectar ao LEGADO. Tente novamente.");
    } finally {
      setPendingHolderId(null);
    }
  }

  return (
    <div className="beneficiary-manager">
      {assignments.length === 0 ? (
        <section className="designation-current">
          <span className="eyebrow">NENHUM VÍNCULO LOCALIZADO</span>
          <h2>Não há estruturas vinculadas a esta conta</h2>
          <p className="workspace-muted">Se alguém cadastrou seu e-mail como testemunha, entre usando exatamente o mesmo endereço confirmado no cadastro.</p>
        </section>
      ) : (
        <section className="designation-list witness-assignment-list">
          {assignments.map((assignment) => (
            <article className="designation-current witness-assignment" key={assignment.witnessId}>
              <div className="designation-current-head">
                <div>
                  <span className="eyebrow">ESTRUTURA VINCULADA</span>
                  <h2>{assignment.structureName}</h2>
                </div>
                <span className="designation-status">{assignment.jurisdiction}</span>
              </div>
              <p className="witness-holder-name">Titular: <strong>{assignment.holderName}</strong></p>
              {assignment.activeCase ? (
                <div className="witness-case-state">
                  <strong>Comunicação já registrada</strong>
                  <span>Estado: {assignment.activeCase.status} · {new Date(assignment.activeCase.reportedAt).toLocaleDateString("pt-BR")}</span>
                </div>
              ) : (
                <button
                  type="button"
                  className="auth-button"
                  disabled={pendingHolderId !== null}
                  onClick={() => report(assignment.holderId)}
                >
                  {pendingHolderId === assignment.holderId ? "Registrando..." : "Comunicar possível falecimento"}
                </button>
              )}
            </article>
          ))}
        </section>
      )}
      {error && <p className="auth-error" role="alert">{error}</p>}
      {success && <p className="auth-success" role="status">{success}</p>}
      <p className="auth-note">A comunicação não é prova de óbito. Nenhum valor, documento ou participação é liberado por esta etapa. A instituição deverá verificar certidão, identidade, vínculo, testemunhas, contestações e regras aplicáveis.</p>
    </div>
  );
}
