# LEGADO Platform

**Digital Succession Registry** — protótipo demonstrativo de registro sucessório digital para estruturas de investimento fictícias e múltiplas jurisdições.

> Projeto educacional do desafio D-6. Aurora e Boreal são jurisdições inteiramente fictícias. Nenhuma operação movimenta dinheiro ou representa aconselhamento jurídico.

## Versão 0.1

- Dashboard responsivo com perfis de demonstração Titular, Beneficiário e Compliance.
- Autenticação gerenciada pelo Neon Better Auth, com verificação de e-mail por OTP.
- Perfil de aplicação sincronizado com a identidade autenticada.
- Cenários sintéticos de Helena Vale (Aurora) e Omar Neri (Boreal).
- Motor determinístico de regras versionadas e máquina de estados.
- Validação de beneficiários e percentuais.
- Simulação de portabilidade e resgate com penalidades fictícias.
- Esquema PostgreSQL/Prisma 6 e primeira migração versionada.
- Health check com verificação real de conexão ao PostgreSQL.
- Testes unitários e CI com auditoria de dependências.

## Stack

Next.js 16, React 19, TypeScript, PostgreSQL 17 (Neon), Prisma ORM 6, Neon Managed Better Auth, Zod e Vitest.

## Requisitos

- Node.js 20.9+
- npm 10+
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

## API demonstrativa

- GET /api/health — verifica aplicação e conexão com PostgreSQL.
- GET /api/demo/scenarios — famílias e casos sintéticos.
- POST /api/designations/validate — valida percentuais e duplicidade.
- POST /api/compliance/evaluate — avalia regras fictícias Aurora/Boreal.
- POST /api/rescue/calculate — calcula penalidade fictícia de resgate.

## Segurança e limites

- Identidade e sessão são gerenciadas pelo Neon Auth; o perfil local é sincronizado por ID autenticado.
- O dashboard ainda exibe dados sintéticos e o seletor de perfil é somente demonstrativo.
- Todos os dados de exemplo são fictícios.
- A biometria e as confirmações são simulações.
- O motor aplica somente regras fictícias versionadas; não interpreta leis reais.
- Não há transferência financeira real.
- SMTP próprio e domínio confiável ainda são necessários antes da produção.
- A autenticação protege o painel, mas as operações de cadastro real e segregação completa por estrutura ainda estão em desenvolvimento.
- Não insira documentos, tokens, credenciais ou dados pessoais no repositório.

Consulte docs/ para especificação, regras fictícias, plano de testes, declaração de IA e limitações.
