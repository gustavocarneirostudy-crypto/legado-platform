# LEGADO Platform

**Digital Succession Registry** — protótipo demonstrativo de registro sucessório digital para estruturas de investimento fictícias e múltiplas jurisdições.

> Projeto educacional do desafio D-6. Aurora e Boreal são jurisdições inteiramente fictícias. Nenhuma operação movimenta dinheiro ou representa aconselhamento jurídico.

## Objetivos da versão 0.1

- Dashboard demonstrativo com perfis Titular, Beneficiário e Compliance.
- Cenários sintéticos de Helena Vale (Aurora) e Omar Neri (Boreal).
- Motor determinístico de regras versionadas.
- Máquina de estados para solicitações sucessórias.
- Simulação de portabilidade e resgate.
- Esquema PostgreSQL/Prisma e documentação técnica.
- Testes unitários das regras centrais.

## Stack

Next.js, React, TypeScript, PostgreSQL, Prisma, Zod e Vitest.

## Requisitos

- Node.js 20.9+
- npm 10+
- PostgreSQL 15+ (opcional para a interface demo; necessário para persistência)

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
npx prisma generate
npx prisma migrate dev --name init
npm run db:seed
```

## Verificações

```bash
npm run typecheck
npm test
npm run build
```

## Segurança e limites

- Os dados incluídos são sintéticos.
- A biometria e as confirmações são simulações.
- O motor não interpreta leis reais; aplica somente regras fictícias versionadas.
- Não há transferência financeira real.
- Documentos, tokens, credenciais e dados pessoais reais não devem ser inseridos nesta demonstração.

Consulte `docs/` para especificação, regras fictícias e limitações.
