"use client";

import { useState } from "react";

type Witness = {
  id: string;
  name: string;
  email: string;
  active: boolean;
};

export function WitnessManager({ initialWitnesses }: { initialWitnesses: Witness[] }) {
  const [witnesses, setWitnesses] = useState(initialWitnesses);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);

  async function addWitness(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch("/api/witnesses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Não foi possível cadastrar a testemunha.");
        return;
      }
      setWitnesses((previous) => [
        ...previous.filter((item) => item.id !== result.witness.id),
        result.witness,
      ].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, "pt-BR")));
      setName("");
      setEmail("");
      setSuccess("Testemunha cadastrada. O cadastro foi registrado na auditoria.");
    } catch {
      setError("Não foi possível conectar ao LEGADO. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  async function deactivateWitness(witnessId: string) {
    setError("");
    setSuccess("");
    setPending(true);
    try {
      const response = await fetch("/api/witnesses/" + encodeURIComponent(witnessId), {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Não foi possível desativar a testemunha.");
        return;
      }
      setWitnesses((previous) => previous.map((item) =>
        item.id === witnessId ? { ...item, active: false } : item
      ));
      setSuccess("Acesso da testemunha desativado e alteração auditada.");
    } catch {
      setError("Não foi possível conectar ao LEGADO. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  const active = witnesses.filter((item) => item.active);
  const inactive = witnesses.filter((item) => !item.active);

  return (
    <div className="beneficiary-manager">
      <section className="designation-current">
        <div className="designation-current-head">
          <div>
            <span className="eyebrow">TESTEMUNHAS ATIVAS</span>
            <h2>{active.length} pessoa(s) autorizada(s)</h2>
          </div>
          <span className="designation-status">{active.length} ativa(s)</span>
        </div>
        {active.length === 0 ? (
          <p className="workspace-muted">Nenhuma testemunha cadastrada.</p>
        ) : (
          <div className="designation-list">
            {active.map((witness) => (
              <div className="designation-row witness-row" key={witness.id}>
                <div>
                  <strong>{witness.name}</strong>
                  <span>{witness.email}</span>
                </div>
                <button
                  type="button"
                  className="remove-beneficiary"
                  disabled={pending}
                  onClick={() => deactivateWitness(witness.id)}
                >
                  Desativar
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <form className="auth-form designation-form" onSubmit={addWitness}>
        <div className="auth-heading">
          <span className="eyebrow">NOVA TESTEMUNHA</span>
          <h2>Cadastre uma pessoa de confiança</h2>
          <p>Use o endereço de e-mail que a pessoa utilizará para criar sua própria conta no LEGADO.</p>
        </div>
        <label className="auth-field">Nome completo
          <input value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={120} autoComplete="name" />
        </label>
        <label className="auth-field">E-mail da testemunha
          <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={256} autoComplete="email" />
        </label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {success && <p className="auth-success" role="status">{success}</p>}
        <button className="auth-button" type="submit" disabled={pending}>
          {pending ? "Salvando..." : "Cadastrar testemunha"}
        </button>
        <p className="auth-note">Esta versão não envia convites por e-mail. A pessoa deverá criar uma conta e confirmar o mesmo endereço cadastrado. O cadastro de testemunha não comprova o falecimento nem autoriza transferências.</p>
      </form>

      {inactive.length > 0 && (
        <section className="designation-history">
          <div className="designation-current-head">
            <div>
              <span className="eyebrow">HISTÓRICO</span>
              <h2>Testemunhas desativadas</h2>
            </div>
          </div>
          {inactive.map((witness) => (
            <div className="history-version" key={witness.id}>
              <div>
                <strong>{witness.name}</strong>
                <span>{witness.email}</span>
              </div>
              <b>Desativada</b>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
