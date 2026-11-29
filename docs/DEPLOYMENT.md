# Deploy e configuração do ambiente

## Estado atual

- Projeto Vercel existente: `legado-platform`, na equipe Sistema Nutri (`sistema-nutri1`).
- Repositório Git conectado: `gustavocarneirostudy-crypto/legado-platform`.
- Branch principal do repositório: `main`.
- Banco PostgreSQL 17 e Neon Managed Better Auth provisionados.
- A integração administrativa Vercel usada nesta sessão não consegue inspecionar este projeto; não interpretar essa limitação como ausência do projeto e não criar um duplicado.

## Vercel

Use o projeto existente `legado-platform`; não crie outro.

- Git: `gustavocarneirostudy-crypto/legado-platform`
- Branch de produção: `main`
- Framework: Next.js
- Install command: `npm install`
- Build command: `npm run build`
- Região das funções: `gru1` (São Paulo)

## Variáveis de ambiente

Confira em Production, Preview e Development:

- `DATABASE_URL`: URL pooled do Neon para conexões da aplicação.
- `DIRECT_URL`: URL direta do Neon para migrations.
- `NEON_AUTH_BASE_URL`: URL do Neon Managed Better Auth.
- `NEON_AUTH_COOKIE_SECRET`: segredo aleatório com pelo menos 32 caracteres.

Gere o segredo localmente com:

~~~bash
openssl rand -base64 32
~~~

Nunca coloque `DATABASE_URL`, `DIRECT_URL` ou `NEON_AUTH_COOKIE_SECRET` no Git. Não compartilhe os valores das variáveis em capturas de tela.

## Neon

- Projeto: `legado-platform`
- Região: AWS São Paulo (`sa-east-1`)
- PostgreSQL: 17
- Banco: `legado`
- Branch principal: `main`
- Use a URL pooled em `DATABASE_URL` e a URL direta em `DIRECT_URL`.

Migrations registradas no banco:
- `20261128164600_init`
- `20261128170500_audit_events_for_entities`
- `20261128213500_beneficiary_account_link`

A migration de vínculo de beneficiário já foi aplicada ao banco e precisa permanecer no histórico versionado. As jurisdições fictícias Aurora e Boreal e suas versões de regra já foram semeadas.

## Neon Auth

- Login por e-mail e senha habilitado.
- Verificação por OTP obrigatória.
- Cadastro habilitado.
- Domínios de aplicação devem permanecer na lista de trusted origins.

Antes de qualquer uso com dados reais:
1. Configure um provedor SMTP próprio.
2. Confirme os domínios de produção nos trusted origins do Neon Auth.
3. Gere e configure um segredo de cookie forte em cada ambiente.
4. Teste cadastro, verificação, login, logout e expiração de sessão.

O remetente compartilhado do Neon é adequado para desenvolvimento/testes, não para operação de produção.

## Verificação pós-deploy

~~~bash
npm run db:migrate:status
~~~

Acesse `/api/health` e confirme que a resposta indica `database=connected`.

**Não execute `npm run db:seed` em produção.** O seed cria/atualiza regras demonstrativas fictícias Aurora e Boreal. Use-o somente em desenvolvimento ou em um ambiente de demonstração isolado. Em produção, uma execução excepcional exige aprovação explícita e `ALLOW_DEMO_SEED=true`.

## Limitações da validação remota

A conexão administrativa disponível nesta sessão não consegue ler o deployment, as variáveis ou os logs do projeto Vercel existente. A verificação de runtime deve ser confirmada no painel Vercel; o CI do GitHub valida código, tipos, testes e build, mas não substitui um teste ponta a ponta no deployment.
