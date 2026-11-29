# LEGADO Platform

**Digital Succession Registry** — protótipo demonstrativo de registro sucessório digital para estruturas de investimento fictícias e múltiplas jurisdições.

> Projeto educacional do desafio D-6. Aurora e Boreal são jurisdições inteiramente fictícias. Nenhuma operação movimenta dinheiro ou representa aconselhamento jurídico.

## Versão 0.5

- Workspace real do titular, conectado ao PostgreSQL.
- Dashboard sintético anterior preservado em /demo.
- Autenticação gerenciada pelo Neon Better Auth, com verificação de e-mail por OTP.
- Seletor de contexto para contas que acumulam vínculos de titular, beneficiário e testemunha.
- Cadastro da estrutura do titular e sincronização com a identidade autenticada.
- Designações versionadas, com alocação total de 100%.
- Identidade estável de beneficiários entre versões, com snapshots para preservar os dados históricos de cada designação.
- Cadastro e desativação de testemunhas de confiança.
- Portal da testemunha com associação por e-mail autenticado.
- Confirmações independentes por testemunhas diferentes da pessoa que comunicou o evento.
- Comunicação de possível falecimento por testemunha autorizada, criando um processo e as reivindicações vinculadas à designação ativa.
- Consulta de processos e trilha de auditoria por estrutura.
- Contestação formal de reivindicação pelo beneficiário durante a janela vigente, com suspensão individual e auditoria.
- Fila de revisão humana restrita a analistas, com atribuição exclusiva e encaminhamento factual para conformidade.
- Auditoria encadeada por SHA-256, incluindo ator, transições, versão de regra e payload.
- Motor determinístico de regras fictícias Aurora/Boreal carregadas por versão vigente no PostgreSQL.
- Avaliação de conformidade com requisitos de confirmações, custódia, revisão humana e contestação derivados das duas jurisdições.
- Cálculo de resgate com faixas de penalidade carregadas da versão de regra vigente.
- Simulação de portabilidade e resgate com penalidades fictícias.
- Esquema PostgreSQL/Prisma 6 e migrations versionadas.
- Health check com verificação real de conexão ao PostgreSQL.
- CI com auditoria de dependências, TypeScript, testes e build de produção.

## Stack

Next.js 16, React 19, TypeScript, PostgreSQL 17 (Neon), Prisma ORM 6, Neon Managed Better Auth, Vercel Blob privado, Zod e Vitest.

## Requisitos

- Node.js 22+
- npm 11.6+
- PostgreSQL 15+

## Desenvolvimento

~~~bash
npm install
cp .env.example .env
npm run dev
~~~

Abra http://localhost:3000. O cadastro exige verificação de e-mail por código.

## Banco de dados

Configure no arquivo .env:
- DATABASE_URL: conexão pooled do Neon para execução serverless.
- DIRECT_URL: conexão direta do Neon para migrations.
- NEON_AUTH_BASE_URL: URL do Neon Managed Better Auth.
- NEON_AUTH_COOKIE_SECRET: segredo local com pelo menos 32 caracteres; gere com openssl rand -base64 32.

Depois execute:

~~~bash
npm run db:generate
npm run db:migrate:deploy
npm run db:seed
~~~

## Fluxos da aplicação

- / — workspace real do titular.
- /access — seletor autenticado entre os contextos de titular, beneficiário e testemunha quando há vínculos correspondentes.
- /setup — cadastro inicial da estrutura.
- /beneficiaries — criação e histórico de designações.
- /beneficiary — portal restrito de consulta de reivindicações vinculadas ao e-mail confirmado, com solicitação auditada de contato seguro.
- /witnesses — cadastro e desativação de testemunhas.
- /witness — portal da testemunha e comunicação de possível falecimento.
- /cases — consulta de processos sucessórios e contestações abertas.
- /review — fila de revisão humana, exclusiva para contas com papel ANALYST atribuído por administrador.
- /review/evidence — fila de documentos com varredura limpa, visualização protegida e revisão documental por analista.
- /review/verification — pré-análise dos pacotes documentais por identidade civil, vínculo familiar e representação legal; não substitui KYC/IDV nem parecer jurídico.
- /jurisdictions — consulta das regras fictícias vigentes e suas versões.
- /audit — consulta da trilha de auditoria e verificação das cadeias.
- /demo — dashboard sintético original, apenas para demonstração.

## API principal

- GET/POST /api/holder — consulta e cadastro da estrutura do titular.
- GET/POST /api/designations — consulta e criação de versões de beneficiários.
- GET /api/beneficiaries — alocações e snapshots por versão.
- GET/POST /api/witnesses — consulta e cadastro de testemunhas.
- DELETE /api/witnesses/:witnessId — desativação de testemunha.
- GET /api/witness/assignments — estruturas associadas ao e-mail verificado.
- POST /api/witness/report — comunicação de possível falecimento e abertura do processo.
- POST /api/witness/confirm — confirmação independente vinculada às reivindicações do processo, sem permitir que o comunicante confirme o próprio evento.
- GET /api/jurisdictions — consulta das versões vigentes de regras.
- POST /api/compliance/evaluate — avaliação demonstrativa com versões vigentes das duas jurisdições.
- POST /api/rescue/calculate — cálculo demonstrativo com tabela de penalidades versionada.
- GET /api/audit — eventos relacionados à estrutura e verificação da cadeia.
- GET /api/health — estado da aplicação e conexão com PostgreSQL.
- POST /api/evidence/upload — upload presigned privado, condicionado à configuração do Blob privado.
- GET /api/evidence/:evidenceId/content — visualização protegida para analistas de evidências limpas em revisão ou já aceitas para a próxima etapa.
- POST /api/internal/evidence-scan/lease — reserva HMAC autenticada e URL GET privada de curta duração para o worker antimalware.
- POST /api/webhooks/evidence-scan — callback HMAC autenticado com lease e hash SHA-256 do arquivo.

## Segurança e limites

- O e-mail verificado é usado para associar a conta da testemunha; isso não equivale a prova de identidade civil.
- A comunicação da testemunha apenas cria um processo no estado REPORTED e reivindicações vinculadas. Não comprova óbito nem autoriza acesso a valores ou transferências.
- O portal do beneficiário consulta apenas reivindicações abertas associadas ao e-mail autenticado e confirmado; não existe busca pública por nome, CPF ou patrimônio.
- Associação explícita da conta do beneficiário ao registro por correspondência exata de e-mail confirmado, com auditoria e idempotência; isso não equivale à verificação de identidade civil.
- A solicitação de contato do beneficiário apenas avança sua reivindicação de REPORTED para CONTACT_PENDING e gera auditoria; não envia documentos, não comprova identidade e não autoriza transferência.
- A contestação só pode ser aberta durante uma janela válida e suspende a reivindicação contestada; não decide seu mérito.
- O painel /review exige papel ANALYST e registra uma conclusão factual atribuída; a conclusão apenas encaminha para conformidade, sem aprovar direitos ou liberar ativos.
- A associação da conta por e-mail não equivale à verificação de identidade. O upload privado e a revisão documental estão implementados no código, mas dependem de Blob privado conectado ao projeto LEGADO correto e de scanner antimalware real. Sem essas configurações, incluindo EVIDENCE_BLOB_ACCESS_MODE=private, o endpoint retorna 503 e nenhum arquivo sai da quarentena. KYC/IDV, biometria, comprovação de parentesco, assinatura qualificada e notificação transacional ainda não estão integrados.
- O dashboard /demo usa dados sintéticos e perfis ilustrativos.
- Aurora e Boreal são regras fictícias; o motor não interpreta leis reais.
- Não há transferência financeira real.
- SMTP próprio e domínio confiável ainda são necessários antes da produção.
- Não insira documentos, tokens, credenciais ou dados pessoais reais nesta versão.

Consulte docs/ para especificação, regras fictícias, plano de testes, declaração de IA, segurança e implantação.

## Contrato do scanner
Consulte [docs/SCANNER_INTEGRATION.md](docs/SCANNER_INTEGRATION.md) para o formato HMAC, reserva de arquivos, URL privada temporária e callback de resultado.
