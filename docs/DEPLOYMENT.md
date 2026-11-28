# Deploy e configuração do ambiente

## Estado atual

O banco PostgreSQL 17 e o Neon Managed Better Auth estão provisionados. O repositório compila no GitHub Actions. A criação do projeto Vercel ainda depende de permissão válida na equipe Vercel.

## Vercel

Crie um projeto chamado legado-platform e conecte o repositório:

- Git: gustavocarneirostudy-crypto/legado-platform
- Branch de produção: main
- Framework: Next.js
- Install command: npm install
- Build command: npm run build
- Região das funções: gru1 (São Paulo)

## Variáveis de ambiente

Configure em Production, Preview e Development:

- DATABASE_URL: URL pooled do Neon para conexões da aplicação.
- DIRECT_URL: URL direta do Neon para migrations.
- NEON_AUTH_BASE_URL: https://ep-autumn-pond-b6a1lbpj.neonauth.c-2.sa-east-1.aws.neon.tech/legado/auth
- NEON_AUTH_COOKIE_SECRET: segredo aleatório com pelo menos 32 caracteres.
- NEXT_PUBLIC_APP_NAME: LEGADO

Gere o segredo localmente com:

~~~bash
openssl rand -base64 32
~~~

Nunca coloque DATABASE_URL, DIRECT_URL ou NEON_AUTH_COOKIE_SECRET no Git.

## Neon

- Projeto: legado-platform
- Região: AWS São Paulo (sa-east-1)
- PostgreSQL: 17
- Banco: legado
- Branch principal: main
- Use a URL pooled em DATABASE_URL e a URL direta em DIRECT_URL.

As duas migrations iniciais já foram aplicadas e registradas na tabela _prisma_migrations. As jurisdições fictícias Aurora e Boreal e suas versões de regra já foram semeadas.

## Neon Auth

- Login por e-mail e senha habilitado.
- Verificação por OTP obrigatória.
- Cadastro habilitado para contas de titulares.
- Localhost permitido para desenvolvimento.

Antes de produção:
1. Configure um provedor SMTP próprio.
2. Adicione o domínio final aos trusted origins do Neon Auth.
3. Gere um novo segredo de cookie para o ambiente de produção.
4. Teste cadastro, verificação, login, logout e expiração de sessão.

O remetente compartilhado do Neon é adequado para desenvolvimento/testes, não para operação de produção.

## Verificação pós-deploy

~~~bash
npm run db:migrate:status
npm run db:seed
~~~

Acesse /api/health e confirme que a resposta indica database=connected.

## Bloqueio atual

A integração Vercel conectada não tem permissão para criar projetos e o token disponível no ambiente CLI é inválido. O deploy só poderá ser concluído depois de conceder acesso válido à equipe Vercel ou conectar o projeto manualmente no painel.
