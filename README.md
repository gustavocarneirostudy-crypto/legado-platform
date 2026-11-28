# LEGADO Platform

**Digital Succession Registry** — protótipo demonstrativo de registro sucessório digital para estruturas de investimento fictícias e múltiplas jurisdições.

> Projeto educacional do desafio D-6. Aurora e Boreal são jurisdições inteiramente fictícias. Nenhuma operação movimenta dinheiro ou representa aconselhamento jurídico.

## Versão 0.1

- Dashboard responsivo com perfis de demonstração Titular, Beneficiário e Compliance.
- Cenários sintéticos de Helena Vale (Aurora) e Omar Neri (Boreal).
- Motor determinístico de regras versionadas.
- Máquina de estados para solicitações sucessórias.
- Simulação de portabilidade e resgate.
- Esquema PostgreSQL/Prisma 6.
- Testes unitários para regras, transições e cálculos.

## Stack

Next.js 16, React 19, TypeScript, PostgreSQL, Prisma ORM 6, Zod e Vitest.

## Requisitos

- Node.js 20.9+
- npm 10+
- PostgreSQL 15+ (necessário para persistência; a demonstração visual usa dados sintéticos locais)

## Desenvolvimento

```bash
npm install
cp .env.example .env
npm run dev
```

Abra http://localhost:3000.

## Banco de dados

Configure `DATABASE_URL` em `.env` e execute:

```bash
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

## Verificações

```bash
npm run typecheck
npm test
npm run build
```

## Segurança e limites

- Todos os dados incluídos são sintéticos.
- A biometria e as confirmações são simulações.
- O motor aplica somente regras fictícias versionadas; não interpreta leis reais.
- Não há transferência financeira real.
- Não insira documentos, tokens, credenciais ou dados pessoais reais nesta demonstração.

Consulte `docs/` para especificação, regras fictícias e limitações.
