# Segurança e privacidade

## Controles implementados no protótipo
- Identidade e sessão gerenciadas pelo Neon Managed Better Auth.
- Verificação de e-mail por OTP obrigatória no cadastro.
- Cookie de sessão protegido por segredo de ambiente; não armazenar esse segredo no Git.
- Rotas de titular, beneficiários, designações, testemunhas, processos e auditoria exigem sessão autenticada.
- Consultas e alterações de designações são limitadas ao titular associado à conta.
- Acesso ao portal de testemunha exige correspondência exata entre o e-mail autenticado e o e-mail cadastrado como testemunha ativa.
- A comunicação de evento é limitada à estrutura para a qual a pessoa está cadastrada como testemunha.
- A abertura de processo exige que o número de testemunhas ativas alcance o mínimo definido pela versão vigente da jurisdição da estrutura.
- Alterações no grupo de testemunhas e abertura do processo usam o mesmo bloqueio transacional para evitar corrida na contagem.
- A pessoa que abriu o processo não pode confirmar a própria comunicação; confirmações são únicas por testemunha e reivindicação.
- Validação de entrada com Zod e validação de percentuais no servidor.
- APIs de avaliação de conformidade e cálculo de resgate exigem sessão e leem a versão vigente das regras no PostgreSQL.
- As regras são fictícias e a vigência é selecionada por data efetiva e expiração; não há interpretação de legislação real.
- Identidade de beneficiários reaproveitada apenas quando a correspondência é suficientemente inequívoca; os dados de cada versão são preservados em snapshots.
- Conexão PostgreSQL via Prisma; URL pooled para runtime e URL direta para migrations.
- Eventos de auditoria encadeados por SHA-256. O hash cobre ator, ação, caso, estados, versão da regra, payload e hash anterior.
- CI executa npm audit, TypeScript, testes unitários e build de produção.

## Limites de segurança atuais
- O hash encadeado permite detectar alterações nos eventos se a cadeia não for recalculada; não torna o banco inviolável. Um administrador com privilégios suficientes ainda poderia reescrever registros e hashes.
- Não há ainda checkpoint externo assinado, armazenamento WORM ou trilha independente.
- A verificação do e-mail prova controle da caixa postal, não identidade civil, parentesco ou legitimidade sucessória.
- A comunicação por testemunha apenas abre um processo no estado REPORTED; não comprova o falecimento nem libera dados patrimoniais.
- O seletor de perfil no dashboard /demo é demonstrativo e não concede permissões reais.
- Papéis de beneficiário, testemunha, analista e auditor ainda não têm autorização completa no backend.
- O cadastro de beneficiários está disponível apenas no contexto do titular autenticado; reivindicação por beneficiário ainda não está implementada.
- O provedor de e-mail compartilhado do Neon é somente para desenvolvimento/testes. Produção exige SMTP próprio e domínio confiável.
- O Blob privado e o scanner antimalware ainda não estão conectados ao projeto correto; o código de upload e fila está preparado, mas falha fechado. KYC/IDV, biometria e assinatura qualificada ainda não estão integrados.
- Não usar dados pessoais, documentos reais ou valores patrimoniais reais nesta versão.

## Contestação de beneficiário
- A contestação exige sessão autenticada, e-mail confirmado e correspondência exata entre o e-mail da conta e o snapshot de identidade da reivindicação.
- A API bloqueia a reivindicação e o processo durante a transação, verifica a janela de contestação no servidor e só aceita `CONTESTATION_WINDOW → SUSPENDED`.
- Uma contestação aberta para a mesma reivindicação é idempotente; o payload de auditoria guarda categoria e identificadores, mas não copia o texto livre da contestação.
- O registro suspende somente a reivindicação contestada. A resolução depende de revisão humana; o formulário não aceita documentos nem autoriza transferência.
- A fila `/review` exige papel `ANALYST` no banco; não existe promoção de papel pelo próprio usuário. O início da revisão cria parecer `IN_PROGRESS` e atribui a reivindicação a um único analista.
- Apenas o analista atribuído pode concluir a revisão. A conclusão factual atualiza a contestação para `UPHELD` ou `DISMISSED` e encaminha a reivindicação para `COMPLIANCE_REVIEW`; não aprova, rejeita nem executa a sucessão.
- O resumo da revisão fica no registro de parecer; a auditoria guarda apenas identificadores, resultado e metadados, não o texto livre.
- A interface só é exibida quando a reivindicação já está em `CONTESTATION_WINDOW` e possui prazo futuro. O fluxo atual de comunicação por testemunha ainda não avança por recebimento documental e verificação de identidade; portanto, novos processos não chegam a essa janela até a implementação dessas etapas anteriores.

## Requisitos antes de produção
- Revisão independente de autenticação, autorização, isolamento entre titulares e gestão de sessão.
- Provedor de identidade/documentos e armazenamento privado com criptografia, URLs assinadas e política de retenção.
- Segredos de produção em gerenciador de segredos, nunca em arquivos versionados.
- Backups, recuperação, monitoramento, resposta a incidentes e política de exclusão/retention.
- Regras jurídicas revisadas por profissionais habilitados em cada jurisdição real.

O protótipo não substitui cartórios, advogados, tribunais, instituições financeiras ou autoridades competentes.


## Portal do beneficiário

- O seletor `/access` mostra somente contextos inferidos de uma estrutura do próprio usuário, de reivindicações associadas ao e-mail autenticado ou de convites de testemunha ativos.
- Contas com mais de um vínculo podem escolher o portal sem converter um vínculo em permissão para outro.
- A ação de contato exige sessão e e-mail confirmado, bloqueia a reivindicação em transação, confere novamente a associação exata do e-mail e só permite a transição `REPORTED → CONTACT_PENDING`.
- A solicitação de contato é idempotente em `CONTACT_PENDING` e gera evento de auditoria sem incluir documentos ou dados patrimoniais no payload.

- A consulta exige sessão autenticada e endereço de e-mail confirmado pelo fluxo OTP.
- O servidor retorna somente reivindicações associadas ao e-mail exato da conta autenticada e com processo não encerrado.
- A página não permite busca por nome, CPF, número de processo ou patrimônio.
- O portal não revela valor total da posição, documentos de outros beneficiários nem dados pessoais do titular.
- Uma comunicação registrada não prova o óbito, identidade, parentesco ou autorização de transferência.
- Menores e pessoas representadas dependem de comprovação própria do representante legal e revisão humana; o protótipo não executa esse procedimento.
- O upload documental está implementado no código, mas permanece desabilitado até conectar Blob privado e scanner real. Também não há biometria, notificação real, escolha operacional ou movimentação de ativos no portal.


## Associação da conta do beneficiário
- A associação exige sessão autenticada, e-mail confirmado e correspondência exata entre o e-mail da conta e o e-mail do snapshot da designação usada pelo processo.
- A operação bloqueia a reivindicação e o processo durante a transação, não associa reivindicações encerradas e é idempotente para a mesma conta e registro.
- O vínculo registra apenas a associação da conta ao registro e a data de confirmação do e-mail. A auditoria guarda identificadores e o método de associação, sem copiar o endereço de e-mail.
- O estado inicial é `EMAIL_CONFIRMED`; ele não significa identidade civil verificada, parentesco comprovado, representação legal ou reconhecimento de direito sucessório.
- O portal continua consultando somente reivindicações abertas vinculadas ao e-mail confirmado. A associação não amplia o escopo de acesso a outros titulares ou processos.
- O upload privado e a revisão de legibilidade/tipo documental estão implementados no código, mas só são ativados com Blob privado e scanner real. KYC/IDV e comprovação de parentesco ainda dependem de fornecedor e processo especializado.


## Controle efetivo do vínculo do beneficiário
- A conta precisa possuir um vínculo ativo em `BeneficiaryAccountLink` antes de consultar detalhes do processo, solicitar contato ou registrar contestação.
- A correspondência de e-mail confirmado é usada apenas para permitir a criação inicial do vínculo; depois disso, as ações do portal exigem o vínculo persistido e não revogado.
- Um vínculo com estado `REVOKED` é terminal para autoatendimento. O próprio usuário não pode reativá-lo; a revisão exige canal oficial e ação administrativa controlada.
- A página pode informar que existe uma comunicação associada ao e-mail, mas oculta os detalhes do processo até a associação ser concluída.


## Ciclo técnico de evidências — código implementado, configuração externa pendente
- O estado autoritativo da evidência é `Evidence.status`; o campo legado `verified` não deve ser usado para autorização ou decisão.
- Cada objeto deve ser referenciado por uma chave opaca privada em `storageRef`; URLs públicas ou pré-assinadas nunca são persistidas no banco ou na auditoria.
- Uma evidência começa em quarentena. Somente um resultado de varredura antimalware limpo pode movê-la para revisão humana.
- Falha do scanner mantém o arquivo em quarentena; arquivo infectado é rejeitado e nunca chega à fila humana.
- Somente papel `ANALYST` pode revisar evidência limpa em `PENDING_REVIEW`. A aprovação não substitui análise jurídica nem comprova parentesco por si só.
- O schema registra tipo, hash SHA-256, MIME type, tamanho, provedor, responsável pelo envio, revisor, horários e código de revisão. Não armazena nome original do arquivo.
- Os endpoints de upload e visualização existem, mas falham fechado enquanto o Blob privado não estiver conectado ao projeto correto e `EVIDENCE_BLOB_ACCESS_MODE=private` não estiver definido. O Object Storage do Neon não atende à região `aws-sa-east-1` e a conta Vercel conectada não lista o projeto LEGADO.


## Callback autenticado do scanner de evidências
- O endpoint `POST /api/webhooks/evidence-scan` aceita somente JSON assinado por HMAC-SHA256 com segredo de pelo menos 32 bytes.
- A assinatura cobre o timestamp Unix e o corpo bruto exato; a janela de relógio é de cinco minutos e a comparação usa `timingSafeEqual`.
- O corpo tem limite de 8 KiB, schema estrito, identificador de evento único, lease atual e hash SHA-256 do arquivo.
- O scanner reserva um arquivo por `POST /api/internal/evidence-scan/lease`, autenticado pelo mesmo HMAC; recebe uma URL GET privada válida por dois minutos e um lease válido por cinco minutos.
- O callback precisa apresentar o lease atual; callbacks atrasados ou de um worker cujo lease foi substituído são rejeitados. Há limite de cinco tentativas automáticas.
- Eventos repetidos são idempotentes; reutilização do mesmo ID com conteúdo diferente é rejeitada.
- Cada resultado é registrado em `EvidenceScanEvent`. Essa tabela é histórico de aplicação, não armazenamento WORM nem prova independente de integridade.
- Sem `EVIDENCE_SCANNER_WEBHOOK_SECRET`, o endpoint de reserva e o callback respondem 503. Nenhum scanner externo está conectado; por isso, arquivos enviados, quando a infraestrutura for configurada, permanecerão em quarentena até a integração do worker.


## Upload e revisão de evidências — implementação de código
- O endpoint `POST /api/evidence/upload` usa `handleUploadPresigned` do Vercel Blob e só emite URLs para operações PUT privadas após autenticação e autorização do vínculo ativo do beneficiário.
- O token de upload é limitado ao pathname de um único documento, ao MIME type permitido, a 10 MB e a uma validade de cinco minutos. A rota exige origem igual à origem da aplicação para a emissão do URL.
- O pathname é opaco e gerado com UUID dentro da pasta do processo; o nome original do arquivo não é persistido. Cada reivindicação aceita no máximo dez documentos e a contagem é protegida por bloqueio transacional.
- No callback assinado do Vercel Blob, o servidor revalida o vínculo, lê o objeto privado, confere tamanho, MIME type e assinatura binária de PDF/JPEG/PNG, calcula SHA-256 e só então cria a evidência em `QUARANTINED/PENDING`.
- O banco guarda somente o pathname privado em `storageRef`, com unicidade; nunca guarda URL pública, URL presigned ou token.
- A rota de visualização só entrega arquivos em `PENDING_REVIEW/CLEAN` a contas com papel `ANALYST`; a resposta usa no-store, nosniff e CSP sandbox. Cada visualização gera evento de auditoria.
- O painel `/review/evidence` permite aceitar o arquivo apenas para a etapa seguinte de verificação ou rejeitá-lo por códigos fechados. A aprovação não altera o estado de identidade do beneficiário nem comprova parentesco, tutela ou direito sucessório.
- O código falha fechado enquanto o Blob privado não estiver conectado ao projeto correto e a chave pública do callback não estiver configurada.
- A conexão Vercel disponível nesta sessão lista outro projeto, não o projeto LEGADO; nenhum armazenamento foi criado ou conectado. O scanner externo também não está conectado. Portanto, não envie documentos reais: mesmo com o endpoint implementado, os arquivos não avançam da quarentena sem scanner real.

- A configuração do upload exige a variável explícita `EVIDENCE_BLOB_ACCESS_MODE=private`, além das credenciais do store e da chave pública do callback. Isso mantém o fluxo bloqueado por padrão e evita uso acidental de um store público.

- O formato de assinatura do worker é HMAC-SHA256 em hexadecimal sobre `timestamp + "." + corpo bruto`, com os cabeçalhos `x-legado-timestamp` e `x-legado-signature`. O mesmo segredo autentica a reserva e o callback; detalhes e exemplos estão em `docs/SCANNER_INTEGRATION.md`.


## Pré-análise de documentos por categoria
- A fila `/review/verification` exige papel `ANALYST`, e-mail confirmado, processo aberto e ausência de contestação ativa.
- A categoria de identidade civil exige evidência `IDENTITY_DOCUMENT`; vínculo familiar exige `RELATIONSHIP_PROOF`; representação legal exige `GUARDIAN_PROOF`.
- Para marcar um pacote como `READY_FOR_SPECIALIST`, o servidor exige documento do tipo correspondente, com `Evidence.status=VERIFIED`, `scanStatus=CLEAN` e `storageProvider=VERCEL_BLOB`.
- A decisão grava somente código fechado, identificadores dos documentos, contagem, analista e horário. Não armazena texto livre de análise ou dados pessoais adicionais.
- Os únicos resultados são `READY_FOR_SPECIALIST`, `NEEDS_DOCUMENTS` e `BLOCKED`. Não existe opção de confirmar identidade civil, parentesco ou representação legal nesta tela.
- `READY_FOR_SPECIALIST` significa apenas que o pacote foi pré-analisado e organizado. Nenhum documento é enviado a fornecedor externo por esta ação e nenhuma verificação KYC/IDV ou decisão jurídica é simulada.
- A visualização protegida de documentos também permite arquivos já aceitos para a próxima etapa, sempre com autenticação de analista, scan limpo, Blob privado e evento de auditoria.

- A detecção de configuração privada reconhece OIDC no runtime Vercel (store conectado por `BLOB_STORE_ID` e contexto OIDC da plataforma) e token estático apenas para desenvolvimento local. Não exige que `VERCEL_OIDC_TOKEN` exista como variável de ambiente em runtime, pois as Functions recebem o token OIDC no cabeçalho de contexto da requisição.

- Uma categoria não pode ser marcada pronta enquanto houver outro arquivo dessa mesma categoria em quarentena ou revisão documental pendente, mesmo que exista um documento anterior aceito. O envio de um novo arquivo invalida a pré-análise anterior dessa categoria.


## Estado de hospedagem verificado no painel
- O projeto Vercel `legado-platform` está na equipe Sistema Nutri e mostra o repositório GitHub `gustavocarneirostudy-crypto/legado-platform` como conectado.
- O check Vercel do commit `6518ad88374623481933c9d0fd2f46458cb9df38` está em sucesso.
- A integração administrativa disponível para esta sessão não lista nem inspeciona esse projeto; portanto não se deve concluir que o projeto inexiste nem criar um duplicado.
- O estado do Blob privado e das variáveis deve ser verificado diretamente no projeto existente antes de habilitar uploads.
