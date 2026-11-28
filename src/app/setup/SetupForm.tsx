"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function SetupForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [structureName, setStructureName] = useState("");
  const [jurisdiction, setJurisdiction] = useState<"AURORA" | "BOREAL">("AURORA");
  const [positionValue, setPositionValue] = useState("0");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/holder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          structureName,
          jurisdiction,
          positionValue: Number(positionValue),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Não foi possível salvar o cadastro.");
        return;
      }
      router.push("/beneficiaries");
      router.refresh();
    } catch {
      setError("Não foi possível conectar ao LEGADO. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">Nome do titular
        <input value={fullName} onChange={(event) => setFullName(event.target.value)} required minLength={2} maxLength={120} autoComplete="name" />
      </label>
      <label className="auth-field">Nome da estrutura ou investimento
        <input value={structureName} onChange={(event) => setStructureName(event.target.value)} required minLength={2} maxLength={120} placeholder="Ex.: Holding familiar" />
      </label>
      <label className="auth-field">Jurisdição de referência
        <select value={jurisdiction} onChange={(event) => setJurisdiction(event.target.value as "AURORA" | "BOREAL")}>
          <option value="AURORA">Aurora (jurisdição demonstrativa)</option>
          <option value="BOREAL">Boreal (jurisdição demonstrativa)</option>
        </select>
      </label>
      <label className="auth-field">Valor de referência (R$)
        <input type="number" min="0" step="0.01" value={positionValue} onChange={(event) => setPositionValue(event.target.value)} required />
      </label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="auth-button" type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar estrutura e continuar"}</button>
      <p className="auth-note">Aurora e Boreal são jurisdições fictícias do protótipo. Não informe valores patrimoniais reais nesta versão.</p>
    </form>
  );
}
