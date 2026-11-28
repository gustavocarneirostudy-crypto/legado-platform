# Máquina de estados da solicitação

Fluxo principal: `REPORTED → CONTACT_PENDING → DOCUMENTS_PENDING → IDENTITY_REVIEW → CONFIRMATION_PENDING → CONTESTATION_WINDOW → COMPLIANCE_REVIEW`.

Saídas:
- `NEEDS_DOCUMENTS`: documentação ou requisitos de custódia incompletos.
- `SUSPENDED`: contestação em aberto.
- `HUMAN_REVIEW`: análise humana obrigatória.
- `APPROVED`: requisitos demonstrativos atendidos.
- `REJECTED`: operação não autorizada no cenário fictício.
- `AWAITING_CHOICE → EXECUTION_PENDING → EXECUTED → CLOSED`.

Guardas:
- Confirmações pertencem a pessoas distintas; a mesma testemunha só confirma uma vez por solicitação.
- Contestação impede execução até resolução humana.
- Prazo só começa após registro das comunicações exigidas.
- Alteração ou revogação não apaga versões anteriores.
- Execução exige parecer aprovado e escolha válida.
- Chave de idempotência impede execução duplicada.
- Corridas entre revogação e abertura do evento devem ser serializadas por transação; a versão aplicada fica registrada.
