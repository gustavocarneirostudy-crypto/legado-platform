# Contrato de integração — scanner antimalware

Este contrato permite conectar um worker antimalware externo sem expor o armazenamento privado publicamente. Nenhum fornecedor ou worker está conectado neste momento.

## Segredo e assinatura

Configure `EVIDENCE_SCANNER_WEBHOOK_SECRET` no ambiente do LEGADO e no gerenciador de segredos do worker. Use um segredo aleatório com pelo menos 32 bytes. Não o coloque no navegador, no repositório ou em logs.

Para cada chamada ao LEGADO:

1. Gere o timestamp Unix atual em segundos como texto de 10 dígitos.
2. Preserve exatamente os bytes/texto do corpo JSON enviado.
3. Calcule `HMAC-SHA256(secret, timestamp + "." + rawBody)`.
4. Envie o digest hexadecimal nos cabeçalhos abaixo.

```http
Content-Type: application/json
x-legado-timestamp: 1795900000
x-legado-signature: <hexadecimal-hmac-sha256>
```

A assinatura tem janela de tolerância de cinco minutos. Não reserializar o JSON depois de calcular o HMAC.

## 1. Reservar um arquivo

Envie um POST assinado para:

```text
POST /api/internal/evidence-scan/lease
```

Corpo exato:

```json
{}
```

Se não houver arquivo elegível, a resposta será:

```json
{"available":false}
```

Quando houver arquivo, a resposta contém:

```json
{
  "available": true,
  "evidenceId": "id-da-evidencia",
  "leaseId": "uuid-da-reserva",
  "fileUrl": "https://url-privada-temporaria",
  "urlExpiresAt": "2026-11-28T23:00:00.000Z",
  "leaseExpiresAt": "2026-11-28T23:03:00.000Z",
  "sha256": "hash-sha256-hexadecimal",
  "contentType": "application/pdf",
  "sizeBytes": 123456,
  "attempt": 1
}
```

- `fileUrl` é uma URL GET presigned para um único objeto privado e expira em dois minutos.
- `leaseId` identifica a reserva e expira em cinco minutos.
- Baixe o arquivo diretamente pela URL, sem acrescentar credenciais públicas.
- Recalcule SHA-256 no worker e compare com o valor recebido antes de reportar o resultado.
- Não registre `fileUrl` em logs nem a compartilhe com terceiros.

O banco reserva um arquivo por vez usando bloqueio transacional e `SKIP LOCKED`. A fila tenta cada arquivo no máximo cinco vezes. Após o limite, o documento permanece em quarentena e exige intervenção operacional.

## 2. Reportar o resultado

Envie um POST assinado para:

```text
POST /api/webhooks/evidence-scan
```

Exemplo de corpo:

```json
{
  "eventId": "a3f2f8d1-3c14-4c8b-8a4f-5f8d1e3c7a90",
  "evidenceId": "id-da-evidencia",
  "leaseId": "uuid-da-reserva",
  "scanner": "clamav",
  "result": "CLEAN",
  "sha256": "hash-sha256-hexadecimal",
  "scannedAt": "2026-11-28T22:58:00.000Z"
}
```

Valores aceitos em `result`:

- `CLEAN`: arquivo segue para `PENDING_REVIEW/CLEAN`, aguardando analista.
- `INFECTED`: arquivo vai para `REJECTED/INFECTED` e nunca aparece na fila humana.
- `ERROR`: arquivo continua em quarentena com estado de varredura `ERROR`; pode ser reservado novamente enquanto houver tentativas.

Regras importantes:

- `eventId` deve ser UUID único por resultado; reenvios idênticos são idempotentes.
- `leaseId` precisa ser o lease atual, não expirado e vinculado à evidência.
- `sha256` precisa coincidir com o hash calculado pelo servidor no recebimento.
- `scannedAt` deve ser ISO 8601 e estar dentro da janela aceita.
- Callback atrasado, lease substituído, hash divergente ou evento reutilizado com conteúdo diferente é rejeitado.
- O scanner nunca aprova documentos, verifica identidade civil, parentesco ou representação legal. Ele apenas determina se o arquivo está limpo.

## 3. Estados resultantes

| Resultado | Estado da evidência | Próxima etapa |
|---|---|---|
| CLEAN | PENDING_REVIEW / CLEAN | Analista avalia legibilidade e tipo |
| INFECTED | REJECTED / INFECTED | Bloqueado; não visualizar |
| ERROR | QUARANTINED / ERROR | Nova tentativa automática limitada |

A aprovação humana no LEGADO apenas encaminha um documento limpo e legível para uma etapa separada de identidade e parentesco. Ela não autoriza resgate, portabilidade ou transferência patrimonial.
