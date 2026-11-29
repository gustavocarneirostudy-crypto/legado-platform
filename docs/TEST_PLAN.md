# Plano de testes — LEGADO 0.1

## Acesso multi-contexto e portal do beneficiário
- Conta sem estrutura e sem vínculos segue para o cadastro de titular.
- Conta com vínculo de beneficiário pode escolher o portal do beneficiário ou iniciar uma estrutura própria como titular.
- Conta com convite de testemunha vê o portal da testemunha; nenhum portal é mostrado sem vínculo correspondente.
- Conta com múltiplos vínculos consegue alternar contexto sem misturar permissões.
- Solicitação de contato do beneficiário exige sessão e e-mail confirmado, valida a associação exata e registra `REPORTED → CONTACT_PENDING`.
- Repetir solicitação em `CONTACT_PENDING` é idempotente; estados posteriores não podem ser regredidos.
- Solicitação de contato não comprova identidade, parentesco, óbito nem autoriza movimentação de ativos.

## Designações
- Percentuais totalizam exatamente 100%.
- Soma abaixo ou acima de 100% é rejeitada.
- Beneficiário duplicado é rejeitado.
- Percentual zero, negativo, não finito ou acima de 100% é rejeitado.

## Identidade, testemunhas e compliance
- Duas confirmações da mesma testemunha contam como uma.
- Duas testemunhas distintas satisfazem o mínimo fictício.
- Documentação ausente mantém a solicitação pendente.
- Beneficiário menor exige evidência de representante/custódia.
- Contestação suspende a execução.
- Boreal exige revisão humana e custodiante aprovado para não residente.

## Contestação formal e revisão humana
- Somente usuário com papel `ANALYST` pode assumir uma reivindicação suspensa.
- Uma reivindicação com revisão `IN_PROGRESS` não pode ser assumida por outro analista.
- Apenas o analista atribuído pode concluir a revisão.
- Conclusão `UPHELD` ou `DISMISSED` encerra a contestação e encaminha a reivindicação para `COMPLIANCE_REVIEW`, sem aprovação ou execução automática.
- O papel `HOLDER`, `BENEFICIARY` ou `AUDITOR` não pode iniciar nem concluir revisão humana.

## Contestação formal
- Beneficiário autenticado e com e-mail confirmado consegue contestar somente reivindicação vinculada ao próprio e-mail.
- Reivindicação fora da janela, com prazo ausente ou prazo expirado não aceita contestação.
- A contestação aberta cria um único registro, suspende a reivindicação e gera auditoria sem armazenar o texto livre no payload.
- Repetição de envio não cria uma segunda contestação aberta.
- Uma contestação não aprova, rejeita nem autoriza execução.

## Máquina de estados
- Transições fora do fluxo são rejeitadas.
- Contestação leva à suspensão.
- Execução não pode ocorrer antes de aprovação e escolha.
- Execução concluída não pode ser executada novamente.

## Resgate
- Aurora aplica 3% antes de 12 meses.
- Boreal aplica 5% antes de 18 meses e 1% depois desse período até o vencimento.
- No vencimento, a penalidade é 0%.
- Valores negativos e taxas fora do intervalo de 0% a 100% são rejeitados.

## Integração contínua
O workflow GitHub Actions executa geração/validação do Prisma Client, auditoria de dependências, verificação TypeScript, testes unitários e build de produção.


## Associação da conta do beneficiário
- Conta autenticada com e-mail confirmado e correspondência exata com o snapshot pode associar o registro.
- Comparação normaliza espaços e caixa do endereço de e-mail.
- E-mail não confirmado, ausente ou divergente não cria associação.
- Reivindicação encerrada ou processo encerrado não pode ser associado.
- Repetir a associação é idempotente e não cria registros duplicados.
- A associação gera auditoria sem incluir o endereço de e-mail no payload.
- O estado `EMAIL_CONFIRMED` nunca é apresentado como identidade civil, parentesco ou direito sucessório verificado.


## Controle de acesso por vínculo do beneficiário
- Antes da associação, a página não exibe detalhes do processo nem habilita contato ou contestação.
- Após associação ativa, os detalhes e ações permitidas ficam disponíveis.
- A API de contato e a API de contestação rejeitam chamadas sem vínculo ativo, mesmo quando a sessão possui e-mail confirmado.
- Um vínculo revogado permanece revogado; a ação de autoatendimento não o reativa nem limpa a data de revogação.
- O portal informa que a reativação de vínculo revogado depende de revisão por canal oficial.


## Ciclo de evidências e quarentena
- Evidência nova começa em `QUARANTINED/PENDING`.
- Resultado limpo do scanner move para `PENDING_REVIEW/CLEAN`.
- Resultado infectado move para `REJECTED/INFECTED`, sem acesso à revisão humana.
- Falha do scanner mantém `QUARANTINED/ERROR`; nova tentativa pode produzir resultado limpo.
- Somente `ANALYST` pode revisar evidência em `PENDING_REVIEW/CLEAN`.
- Aprovação humana move para `VERIFIED/CLEAN`; rejeição move para `REJECTED/CLEAN`.
- Estados finais não podem receber segunda decisão.
- Nenhuma URL pública/pré-assinada deve ser gravada em `storageRef`, logs ou auditoria.
- Sem Blob privado configurado, o endpoint não recebe arquivos; sem scanner real, os arquivos enviados permanecem em quarentena e não são exibidos na fila de analistas.
- Após cinco leases sem resultado válido, o arquivo permanece em quarentena e a interface sinaliza intervenção operacional.


## Callback do scanner
- Rejeitar segredo ausente ou menor que 32 bytes.
- Rejeitar corpo acima de 8 KiB e Content-Type diferente de JSON.
- Validar HMAC-SHA256 do timestamp e corpo bruto, janela de cinco minutos e comparação em tempo constante.
- Rejeitar payload inválido, resultado desconhecido, SHA-256 divergente e transição incompatível.
- Garantir idempotência por providerEventId; reutilização do mesmo ID com dados diferentes deve retornar conflito.
- Resultado CLEAN move apenas evidência em quarentena para revisão pendente; INFECTED rejeita; ERROR mantém quarentena.
- O callback nunca define verified=true e não permite revisão humana nem transferência.


## Upload privado e revisão documental
- Rejeitar upload sem sessão, e-mail confirmado ou vínculo ativo com a reivindicação.
- Rejeitar reivindicação fora dos estados CONTACT_PENDING, DOCUMENTS_PENDING, IDENTITY_REVIEW e NEEDS_DOCUMENTS.
- Rejeitar origem diferente da origem da aplicação na emissão de URL presigned.
- Rejeitar pathname fora da pasta do claim, nome não UUID, extensão incompatível ou tentativa de sobrescrita.
- Rejeitar MIME types fora de PDF/JPEG/PNG e arquivos acima de 10 MB.
- Conferir assinatura binária do arquivo e calcular SHA-256 no servidor após upload privado.
- Criar evidência somente em QUARANTINED/PENDING; callback duplicado não cria registro nem auditoria duplicada.
- Se o vínculo for revogado entre emissão do token e callback, apagar o objeto privado e não criar evidência.
- Visualização só para ANALYST e apenas em PENDING_REVIEW/CLEAN; visualização deve gerar auditoria e resposta no-store.
- Revisão só pode ser concluída por ANALYST; a aprovação apenas encaminha para verificação de identidade/parentesco separada.
- Usuário não pode marcar o próprio arquivo como limpo, verificado ou aprovado.
- Limitar cada reivindicação a dez documentos, inclusive em uploads simultâneos; rejeitar o décimo primeiro e apagar o objeto órfão.
- Reservar um documento por lease HMAC, com URL privada de dois minutos, lease de cinco minutos e limite de cinco tentativas.
- Rejeitar callback com lease expirado, substituído ou hash divergente; aceitar callback duplicado idempotente.
- Sem Blob privado e chave de callback, o endpoint retorna 503; sem scanner real, nenhum documento sai da quarentena.


## Pré-análise de identidade e vínculos
- Exigir ANALYST autenticado e e-mail confirmado; negar HOLDER, BENEFICIARY, WITNESS e AUDITOR.
- Bloquear processos encerrados, reivindicações fora das etapas documentais e reivindicações com contestação aberta.
- Identidade civil só pode ser marcada pronta com documento IDENTITY_DOCUMENT aceito, scan CLEAN e storageProvider VERCEL_BLOB.
- Vínculo familiar só pode ser marcado pronto com RELATIONSHIP_PROOF aceito, scan CLEAN e storageProvider VERCEL_BLOB.
- Representação legal só pode ser marcada pronta com GUARDIAN_PROOF aceito, scan CLEAN e storageProvider VERCEL_BLOB.
- Documento de uma categoria nunca satisfaz automaticamente outra categoria.
- Rejeitar resultado READY_FOR_SPECIALIST quando não houver evidência elegível; permitir NEEDS_DOCUMENTS e BLOCKED para registrar pendências.
- Repetição idêntica da mesma decisão e do mesmo conjunto de evidências deve ser idempotente.
- Registrar mudança de estado e IDs dos documentos na auditoria sem copiar conteúdo documental.
- Beneficiário deve visualizar apenas o status da pré-análise do próprio processo, nunca IDs internos, documentos ou dados do analista.
- A pré-análise não pode marcar IDENTITY_VERIFIED, aprovar direitos, avançar para escolha de resgate/portabilidade ou criar execução.

- Confirmar que a detecção de storage aceita OIDC em runtime Vercel somente com store conectado e modo privado explícito; em ambiente local, aceitar token estático apenas com store ID e chave pública de callback.
- Rejeitar configuração sem BLOB_STORE_ID, BLOB_WEBHOOK_PUBLIC_KEY ou EVIDENCE_BLOB_ACCESS_MODE=private.
- Não exibir reivindicações com contestação aberta na fila de pré-análise; a ação do servidor também deve rejeitar a atualização.

- Se houver ao menos um documento da categoria ainda em QUARANTINED ou PENDING_REVIEW, bloquear READY_FOR_SPECIALIST mesmo quando exista outro documento aceito anteriormente.
- O upload de um novo documento IDENTITY_DOCUMENT, RELATIONSHIP_PROOF ou GUARDIAN_PROOF deve invalidar a pré-análise anterior da categoria correspondente e limpar o snapshot de documentos revisados.
- A pré-análise deve iniciar com NEEDS_DOCUMENTS selecionado por padrão; READY_FOR_SPECIALIST exige escolha explícita do analista.
