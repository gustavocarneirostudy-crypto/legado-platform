"use client";

import { useState, type FormEvent } from "react";
import { uploadPresigned } from "@vercel/blob/client";
import {
  EVIDENCE_UPLOAD_TYPES,
  evidenceExtension,
  isEvidenceUploadClaimStatusAllowed,
  MAX_EVIDENCE_SIZE_BYTES,
  type EvidenceUploadType,
} from "@/lib/domain/evidence-upload";

const typeLabels: Record<EvidenceUploadType, string> = {
  DEATH_CERTIFICATE: "Certidão de óbito",
  IDENTITY_DOCUMENT: "Documento de identidade",
  RELATIONSHIP_PROOF: "Comprovação de vínculo familiar",
  GUARDIAN_PROOF: "Comprovação de representação legal",
  OTHER: "Outro documento solicitado",
};

type Props = {
  claimId: string;
  claimStatus: string;
  storageReady: boolean;
};

export function ClaimEvidenceUpload({ claimId, claimStatus, storageReady }: Props) {
  const [evidenceType, setEvidenceType] = useState<EvidenceUploadType>("DEATH_CERTIFICATE");
  const [pending, setPending] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("document") as File | null;

    if (!file || file.size === 0) {
      setMessage("Selecione um documento antes de continuar.");
      return;
    }

    if (file.size > MAX_EVIDENCE_SIZE_BYTES) {
      setMessage("O arquivo deve ter no máximo 10 MB.");
      return;
    }

    const extension = evidenceExtension(file.type);
    if (!extension) {
      setMessage("Formato não permitido. Envie somente PDF, JPEG ou PNG.");
      return;
    }

    setPending(true);
    setProgress(0);
    setMessage("");

    try {
      const pathname = "evidence/" + claimId + "/" + crypto.randomUUID() + "." + extension;
      await uploadPresigned(pathname, file, {
        access: "private",
        handleUploadUrl: "/api/evidence/upload",
        clientPayload: JSON.stringify({
          claimId,
          evidenceType,
          contentType: file.type,
        }),
        contentType: file.type,
        onUploadProgress: ({ percentage }) => setProgress(Math.round(percentage)),
      });

      setMessage("Arquivo enviado. Ele permanece em quarentena até a varredura antimalware e não comprova identidade ou parentesco.");
      form.reset();
      setEvidenceType("DEATH_CERTIFICATE");
    } catch {
      setMessage("Não foi possível enviar o arquivo. O armazenamento privado pode ainda não estar conectado.");
    } finally {
      setPending(false);
    }
  }

  if (!isEvidenceUploadClaimStatusAllowed(claimStatus)) {
    return (
      <section className="evidence-upload-panel">
        <strong>Envio documental ainda não disponível</strong>
        <p>O processo precisa avançar para a etapa de contato ou solicitação de documentos antes do recebimento de arquivos.</p>
      </section>
    );
  }

  if (!storageReady) {
    return (
      <section className="evidence-upload-panel evidence-upload-disabled">
        <strong>Armazenamento privado aguardando configuração</strong>
        <p>O envio está bloqueado até que o LEGADO esteja conectado a um Blob privado. Nenhum documento será enviado para armazenamento público.</p>
      </section>
    );
  }

  return (
    <section className="evidence-upload-panel">
      <div>
        <span className="eyebrow">DOCUMENTAÇÃO DO PROCESSO</span>
        <strong>Enviar documento para análise</strong>
        <p>PDF, JPEG ou PNG · até 10 MB por arquivo · máximo de 10 documentos por processo. O arquivo será colocado em quarentena e só seguirá para análise após uma varredura antimalware limpa.</p>
      </div>
      <form onSubmit={submit} className="evidence-upload-form">
        <label>
          <span>Tipo de documento</span>
          <select
            value={evidenceType}
            onChange={(event) => setEvidenceType(event.target.value as EvidenceUploadType)}
            disabled={pending}
          >
            {EVIDENCE_UPLOAD_TYPES.map((type) => (
              <option key={type} value={type}>{typeLabels[type]}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Arquivo</span>
          <input
            type="file"
            name="document"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            required
            disabled={pending}
          />
        </label>
        <button className="secondary-action" type="submit" disabled={pending}>
          {pending ? "Enviando " + progress + "%" : "Enviar documento com segurança"}
        </button>
      </form>
      {message && <p className="evidence-upload-message" role="status">{message}</p>}
      <p className="auth-note">Não envie documentos reais neste ambiente demonstrativo. A análise documental não reconhece automaticamente identidade, parentesco ou direitos sucessórios.</p>
    </section>
  );
}
