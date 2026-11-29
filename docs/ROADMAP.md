# Roadmap — LEGADO

## Fase 1 — Fundação e comunicação de evento (concluída no protótipo)
- PostgreSQL 17 no Neon.
- Schema Prisma para titulares, beneficiários, designações, casos, evidências, confirmações, contestações, pareceres, escolhas, execução e auditoria.
- Neon Managed Better Auth com verificação de e-mail por OTP.
- Workspace real do titular conectado ao banco.
- Cadastro da estrutura do titular.
- Designações versionadas com validação de percentuais em 100%.
- Identidade estável de beneficiários e snapshots por versão.
- Cadastro e desativação de testemunhas.
- Portal de testemunhas associado a e-mail verificado.
- Comunicação de possível falecimento e abertura de caso com reivindicações iniciais.
- Confirmações independentes por testemunhas diferentes do comunicante, com trilha de auditoria.
- Consulta de processos e trilha de auditoria por estrutura.
- APIs autenticadas e segregadas pelo titular/testemunha.
- Trilha de auditoria encadeada por SHA-256, incluindo payload e transições.
- CI com auditoria de dependências, typecheck, testes e build.

## Fase 2 — Portal do beneficiário e identidade
- [concluído] Seletor autenticado de contextos para contas que acumulam vínculos de titular, beneficiário e/ou testemunha; cada portal mantém suas próprias verificações.
- Solicitação de contato seguro pelo beneficiário, limitada à reivindicação associada ao e-mail confirmado e registrada na auditoria.
- [concluído no nível de e-mail confirmado] Associar uma conta autenticada a um ou mais registros de beneficiário, sem declarar identidade civil comprovada.
- Fluxo de reivindicação sem revelar se um beneficiário existe para terceiros.
- [pendente] Prova de identidade e verificação de documentos por fornecedor especializado.
- [concluído no código; ativação pendente] Upload privado com URLs assinadas, hash SHA-256, quarentena, lease do scanner e fila de revisão; depende de Blob privado conectado e scanner antimalware real.
- Prova de vínculo/parentesco e representação de menores.
- Notificações transacionais por e-mail e canais alternativos.

## Fase 3 — Processo sucessório
- Contestação formal do beneficiário durante a janela vigente, com suspensão da reivindicação contestada e evento de auditoria; sem decisão automática sobre mérito.
- Fila de revisão humana restrita ao papel ANALYST, com atribuição exclusiva, conclusão factual registrada e encaminhamento para conformidade; sem decisão automática sobre direitos.
- Atestado de óbito e validação documental.
- Confirmações independentes de testemunhas distintas.
- Janela de contestação e suspensão automática em caso de conflito.
- Parecer humano obrigatório em cenários definidos pela jurisdição.
- Histórico de decisões, justificativas e cadeia de custódia de documentos.
- Painel operacional para analistas e auditores.

## Fase 4 — Regras transfronteiriças
- Substituir Aurora/Boreal por jurisdições reais somente após parecer jurídico local.
- Regras versionadas por jurisdição da estrutura, titular e beneficiário.
- Regras de menores, representação, residência fiscal, sucessão e custódia.
- Registro da versão normativa usada em cada decisão.
- Processo de atualização e revisão jurídica das regras.

## Fase 5 — Escolha e execução
- Escolha entre portabilidade e resgate, se aplicável ao produto.
- Simulação de valores, taxas, prazos e impostos.
- Aprovação por dupla alçada.
- Integração com custodiante/administrador por API.
- Idempotência, reconciliação e comprovante da transferência.

## Bloqueios de produção
- Vercel: o projeto existente `legado-platform` está vinculado ao repositório `gustavocarneirostudy-crypto/legado-platform` na equipe Sistema Nutri. O check Vercel do commit `6518ad88374623481933c9d0fd2f46458cb9df38` retornou sucesso. A integração administrativa usada nesta sessão não consegue listar/inspecionar o projeto, portanto a conferência de variáveis e do Blob deve ser feita no painel correto.
- SMTP e domínio de autenticação próprios.
- Fornecedor KYC/IDV e armazenamento documental privado.
- Parecer jurídico para cada jurisdição real.
- Política de retenção, backups, recuperação e resposta a incidentes.
- Revisão independente de segurança e privacidade.


### Limite da etapa de identidade
A associação implementada nesta versão depende de sessão autenticada, e-mail confirmado e correspondência exata com o snapshot da designação. Ela não comprova identidade civil, parentesco, tutela ou direito sucessório. O upload privado e a fila de revisão documental estão implementados no código, mas permanecem bloqueados até configurar o Blob privado e conectar um scanner real.


### Infraestrutura documental — integração de código preparada
O Object Storage do projeto Neon não está disponível na região atual `aws-sa-east-1`. O código agora usa Vercel Private Blob com upload presigned, validação de origem, autorização do vínculo ativo, limite de 10 MB, conferência de assinatura MIME e hash SHA-256 no servidor. O armazenamento continua bloqueado até criar/conectar um Blob privado ao projeto LEGADO correto e disponibilizar conexão do store privado (BLOB_STORE_ID/OIDC), chave pública de webhook e a variável explícita `EVIDENCE_BLOB_ACCESS_MODE=private`. O projeto Vercel `legado-platform` existe e está conectado ao repositório GitHub, conforme confirmado no painel. Nenhum Blob privado foi criado/conectado ainda; a integração administrativa desta sessão não expõe esse projeto para configuração automática.


### Ciclo de evidências — base de dados e regras preparado
- [concluído] Estados explícitos de quarentena, revisão pendente, verificada e rejeitada.
- [concluído] Estado separado de varredura antimalware, com falha mantendo o arquivo em quarentena.
- [concluído] Regras puras que impedem revisão antes de scan limpo e restringem decisão ao papel ANALYST.
- [concluído] Metadados para hash, MIME type, tamanho, provedor, remetente e revisor; sem guardar nome original do arquivo.
- [concluído no código] Upload direto para Vercel Blob privado com URL presigned curta, autorização por vínculo ativo, hash SHA-256, verificação de assinatura de arquivo e registro em quarentena.
- [concluído no código] Visualização protegida para ANALYST apenas quando o documento estiver em PENDING_REVIEW/CLEAN; acesso gera auditoria.
- [concluído no código] Painel documental com ações transacionais de aprovação/rejeição e códigos fechados de revisão.
- [pendente] Criar Blob privado no projeto Vercel LEGADO correto e conectar variáveis OIDC/BLOB_WEBHOOK_PUBLIC_KEY.
- [concluído no código] Endpoint interno HMAC para reservar um arquivo em quarentena e entregar URL GET privada de curta duração ao scanner.
- [concluído no código] Lease de cinco minutos com identificador único, expiração, até cinco tentativas e rejeição de callbacks atrasados ou de leases substituídos.
- [pendente] Conectar scanner antimalware real ao endpoint de reserva e ao callback HMAC; sem scanner, os arquivos permanecem em quarentena.
- [pendente] Migração de dados legados de evidências, se houver registros criados fora do fluxo novo.

A tabela Evidence estava vazia no banco principal quando esta etapa foi iniciada. O schema continua mantendo os campos legados `verified/verifiedAt` por compatibilidade, mas os novos fluxos devem usar somente `status/scanStatus`.


### Reserva e callback do scanner — implementação preparada
- [concluído no código] Endpoint HMAC-SHA256 com janela curta, limite de corpo, schema estrito e segredo fail-closed.
- [concluído no código] Idempotência por ID único de evento, lease vigente e conferência do SHA-256 do arquivo antes de atualizar o estado.
- [concluído no código] Histórico separado de resultados de scanner ligado à evidência.
- [pendente] Configurar armazenamento privado no projeto Vercel correto e segredo do scanner.
- [pendente] Contratar/configurar scanner real e executar testes de ponta a ponta com arquivos de teste inofensivos e amostras de segurança controladas.


### Pré-análise dos pacotes documentais — código implementado
- [concluído no código] Fila ANALYST separada para organizar evidências aceitas por identidade civil, vínculo familiar e representação legal.
- [concluído no código] Cada categoria exige documento do tipo correspondente, com scan limpo, revisão documental aceita e objeto no Blob privado, antes de marcar o pacote como pronto para avaliação especializada.
- [concluído no código] Resultados restritos a pronto para especialista, documentação adicional necessária ou bloqueado; não há opção de marcar identidade, parentesco ou representação como definitivamente verificados.
- [concluído no código] Ações transacionais e auditoria com códigos fechados e snapshot dos IDs dos documentos examinados.
- [concluído no código] Portal do beneficiário mostra o andamento da pré-análise sem expor conteúdo documental.
- [pendente] Integrar fornecedor KYC/IDV real e processo jurídico qualificado para parentesco e representação legal. O estado READY_FOR_SPECIALIST não envia documentos a terceiros nem confirma direitos.
