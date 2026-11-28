# Roadmap — LEGADO

## Fase 1 — Fundação (concluída no protótipo)
- PostgreSQL 17 no Neon.
- Schema Prisma para titulares, beneficiários, designações, casos, evidências, confirmações, contestações, pareceres, escolhas, execução e auditoria.
- Neon Managed Better Auth com verificação de e-mail por OTP.
- Cadastro de estrutura do titular.
- Designações versionadas com validação de percentuais em 100%.
- APIs autenticadas e segregadas pelo titular.
- Trilha de auditoria encadeada por SHA-256, incluindo payload e transições.
- CI com auditoria de dependências, typecheck, testes e build.

## Fase 2 — Portal do beneficiário e identidade
- Relacionar uma identidade autenticada a um ou mais registros de beneficiário.
- Fluxo de reivindicação sem revelar se um beneficiário existe para terceiros.
- Prova de identidade e verificação de documentos por fornecedor especializado.
- Upload privado com URLs assinadas, criptografia, retenção e varredura antimalware.
- Prova de vínculo/parentesco e representação de menores.

## Fase 3 — Processo sucessório
- Comunicação segura após evento de falecimento.
- Atestado de óbito e validação documental.
- Confirmações de testemunhas distintas.
- Janela de contestação.
- Suspensão automática em caso de conflito.
- Parecer humano obrigatório em cenários definidos pela jurisdição.
- Histórico de decisões e justificativas.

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
- Vercel: acesso de criação/deploy pendente.
- SMTP e domínio de autenticação próprios.
- Fornecedor KYC/IDV e armazenamento documental privado.
- Parecer jurídico para cada jurisdição real.
- Política de retenção, backups, recuperação e resposta a incidentes.
- Revisão independente de segurança e privacidade.
