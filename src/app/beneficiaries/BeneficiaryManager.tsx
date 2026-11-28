"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Jurisdiction = "AURORA" | "BOREAL";
type DraftBeneficiary = {
  fullName: string;
  email: string;
  phone: string;
  jurisdiction: Jurisdiction;
  dateOfBirth: string;
  relationship: string;
  percentage: string;
};
type ExistingDesignation = {
  version: number;
  active: boolean;
  createdAt: string;
  allocations: Array<{
    percentage: string;
    beneficiary: { id: string; fullName: string; email: string | null; jurisdiction: Jurisdiction };
  }>;
};

function blankBeneficiary(jurisdiction: Jurisdiction, percentage = "100"): DraftBeneficiary {
  return { fullName: "", email: "", phone: "", jurisdiction, dateOfBirth: "", relationship: "", percentage };
}

export function BeneficiaryManager({
  defaultJurisdiction,
  designations,
}: {
  defaultJurisdiction: Jurisdiction;
  designations: ExistingDesignation[];
}) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [items, setItems] = useState<DraftBeneficiary[]>([blankBeneficiary(defaultJurisdiction)]);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pending, setPending] = useState(false);
  const total = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.percentage) || 0), 0),
    [items],
  );
  const current = designations.find((item) => item.active) ?? designations[0];

  function updateItem(index: number, field: keyof DraftBeneficiary, value: string) {
    setItems((previous) => previous.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [field]: value } : item
    ));
  }

  function rebalanceEvenly(source: DraftBeneficiary[]) {
    const count = source.length;
    const base = Math.floor((100 / count) * 100) / 100;
    const lastShare = Math.round((100 - base * (count - 1)) * 100) / 100;
    return source.map((item, index) => ({
      ...item,
      percentage: String(index === count - 1 ? lastShare : base),
    }));
  }

  function addItem() {
    setItems((previous) => {
      if (previous.length >= 25) return previous;
      return rebalanceEvenly([...previous, blankBeneficiary(defaultJurisdiction, "0")]);
    });
  }

  function removeItem(index: number) {
    setItems((previous) => {
      const next = previous.filter((_, itemIndex) => itemIndex !== index);
      return next.length ? rebalanceEvenly(next) : [blankBeneficiary(defaultJurisdiction)];
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (Math.abs(total - 100) > 0.01) {
      setError("A soma das participações precisa ser exatamente 100%.");
      return;
    }
    setPending(true);
    try {
      const response = await fetch("/api/designations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note,
          beneficiaries: items.map((item) => ({
            fullName: item.fullName,
            email: item.email || undefined,
            phone: item.phone || undefined,
            jurisdiction: item.jurisdiction,
            dateOfBirth: item.dateOfBirth || undefined,
            relationship: item.relationship || undefined,
            percentage: Number(item.percentage),
          })),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error ?? "Não foi possível salvar a designação.");
        return;
      }
      setSuccess("Nova versão de beneficiários registrada e auditada.");
      setItems([blankBeneficiary(defaultJurisdiction)]);
      setNote("");
      router.refresh();
    } catch {
      setError("Não foi possível conectar ao LEGADO. Tente novamente.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="beneficiary-manager">
      {current && (
        <section className="designation-current">
          <div className="designation-current-head">
            <div>
              <span className="eyebrow">VERSÃO ATUAL</span>
              <h2>Designação {current.version}</h2>
            </div>
            <span className="designation-status">{current.active ? "Ativa" : "Histórica"}</span>
          </div>
          <div className="designation-list">
            {current.allocations.map((allocation) => (
              <div className="designation-row" key={allocation.beneficiary.id}>
                <div>
                  <strong>{allocation.beneficiary.fullName}</strong>
                  <span>{allocation.beneficiary.email || allocation.beneficiary.jurisdiction}</span>
                </div>
                <b>{allocation.percentage}%</b>
              </div>
            ))}
          </div>
        </section>
      )}

      {designations.length > 1 && (
        <section className="designation-history">
          <div className="designation-current-head">
            <div>
              <span className="eyebrow">HISTÓRICO VERSIONADO</span>
              <h2>Versões anteriores</h2>
            </div>
          </div>
          {designations.filter((item) => item.version !== current?.version).map((item) => (
            <div className="history-version" key={item.version}>
              <div>
                <strong>Versão {item.version}</strong>
                <span>{new Date(item.createdAt).toLocaleDateString("pt-BR")} · {item.allocations.length} beneficiário(s)</span>
              </div>
              <b>{item.active ? "Ativa" : "Revogada"}</b>
            </div>
          ))}
        </section>
      )}

      <form className="auth-form designation-form" onSubmit={submit}>
        <div className="auth-heading">
          <span className="eyebrow">NOVA VERSÃO</span>
          <h2>Indique seus beneficiários</h2>
          <p>As novas indicações criam uma versão e revogam a anterior, preservando suas alocações e o histórico.</p>
        </div>
        <label className="auth-field">Observação da designação
          <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={500} placeholder="Opcional" />
        </label>

        {items.map((item, index) => (
          <fieldset className="beneficiary-fieldset" key={index}>
            <legend>Beneficiário {index + 1}</legend>
            <div className="beneficiary-fields">
              <label className="auth-field">Nome completo
                <input value={item.fullName} onChange={(event) => updateItem(index, "fullName", event.target.value)} required minLength={2} maxLength={120} />
              </label>
              <label className="auth-field">Parentesco ou vínculo
                <input value={item.relationship} onChange={(event) => updateItem(index, "relationship", event.target.value)} maxLength={80} placeholder="Ex.: filha, cônjuge" />
              </label>
              <label className="auth-field">E-mail
                <input type="email" value={item.email} onChange={(event) => updateItem(index, "email", event.target.value)} maxLength={256} />
              </label>
              <label className="auth-field">Telefone
                <input type="tel" value={item.phone} onChange={(event) => updateItem(index, "phone", event.target.value)} maxLength={32} />
              </label>
              <label className="auth-field">Jurisdição do beneficiário
                <select value={item.jurisdiction} onChange={(event) => updateItem(index, "jurisdiction", event.target.value)}>
                  <option value="AURORA">Aurora (demonstrativa)</option>
                  <option value="BOREAL">Boreal (demonstrativa)</option>
                </select>
              </label>
              <label className="auth-field">Data de nascimento
                <input type="date" value={item.dateOfBirth} onChange={(event) => updateItem(index, "dateOfBirth", event.target.value)} />
              </label>
              <label className="auth-field share-field">Participação (%)
                <input type="number" min="0.01" max="100" step="0.01" value={item.percentage} onChange={(event) => updateItem(index, "percentage", event.target.value)} required />
              </label>
            </div>
            {items.length > 1 && <button type="button" className="remove-beneficiary" onClick={() => removeItem(index)}>Remover beneficiário</button>}
          </fieldset>
        ))}

        <div className="designation-actions">
          <button type="button" className="secondary-action" onClick={addItem} disabled={items.length >= 25}>Adicionar beneficiário</button>
          <div className={Math.abs(total - 100) <= 0.01 ? "share-total valid" : "share-total"}>
            Total distribuído <strong>{total.toFixed(2).replace(".", ",")}%</strong>
          </div>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {success && <p className="auth-success" role="status">{success}</p>}
        <button className="auth-button" type="submit" disabled={pending || Math.abs(total - 100) > 0.01}>
          {pending ? "Registrando..." : "Registrar nova versão"}
        </button>
      </form>
    </div>
  );
}
