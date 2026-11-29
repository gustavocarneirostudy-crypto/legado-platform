# Relatório de auditoria — LEGADO

**Data:** 28/11/2026  
**Branch auditada:** `main`  
**Repositório:** `gustavocarneirostudy-crypto/legado-platform`

## Resultado executivo

A branch principal foi corrigida e validada em CI. O primeiro acesso de uma conta sem estrutura, vínculo de testemunha ou reivindicação de beneficiário agora direciona para `/setup`. O projeto Vercel existente foi mantido; nenhuma hospedagem foi recriada e nenhum cadastro ou registro do banco foi apagado.

## Problemas encontrados e correções

1. **Roteamento após login:** uma lista vazia de reivindicações era tratada como verdadeira. A verificação agora usa a quantidade de resultados e uma função de destino testada.
2. **Locks Prisma/PostgreSQL:** cinco rotas usavam diretamente uma função PostgreSQL que retorna `void`. Os locks foram centralizados em uma função namespaced de 64 bits, com retorno SQL legível pelo Prisma.
3. **Percentuais:** a soma aceitava tolerância de 0,01 apesar de o banco guardar duas casas decimais. A validação agora trabalha em centésimos e exige exatamente 100,00%.
4. **Auditoria:** a verificação da cadeia SHA-256 foi centralizada entre a página e a API. Eventos sem ator identificável agora invalidam a cadeia.
5. **Valores monetários:** titular e simulação de resgate agora rejeitam mais de duas casas decimais, alinhando entradas com o armazenamento em centavos.\n6. **Schema/migrations:** a migration `20261128213500_beneficiary_account_link`, já aplicada no Neon, foi incorporada ao histórico da branch principal. O checksum do arquivo versionado corresponde ao checksum registrado no banco.
7. **Limpeza:** removidas as APIs redundantes e sem consumidores `/api/demo/scenarios` e `/api/designations/validate`; removido o matcher antigo de `/api/cases`; corrigida a documentação duplicada.
8. **Segurança operacional:** arquivos `.env.*` e `.vercel` passaram a ser ignorados pelo Git; o seed de jurisdições fictícias é bloqueado por padrão em produção.
9. **Ambiente de build:** Node 22 e npm 10.8.2 foram alinhados ao projeto; a configuração TypeScript foi sincronizada com as mudanças exigidas pelo Next.js 16.

## Dados verificados no Neon

A consulta foi limitada a contagens, sem ler ou expor dados pessoais:

- Contas de aplicação: 1
- Estruturas de titular: 0
- Beneficiários: 0
- Vínculos de conta de beneficiário: 0
- Vínculos ativos de testemunha: 0

Portanto, para a conta existente, o destino inicial correto é `/setup`.

Migrations registradas no banco:
- `20261128164600_init`
- `20261128170500_audit_events_for_entities`
- `20261128213500_beneficiary_account_link`

## Validação automatizada

Última execução integral aprovada: GitHub Actions run `46211552734`.

- Instalação de dependências: aprovada
- Geração do Prisma Client: aprovada
- Validação do schema Prisma: aprovada
- `npm audit --audit-level=moderate`: zero vulnerabilidades
- TypeScript: aprovado
- Vitest: 60 testes em 11 arquivos aprovados
- Build de produção Next.js 16.4.6: aprovado
- Check Vercel do commit auditado: sucesso

O build do Next.js 16 concluiu sem alterações pendentes no `tsconfig.json` versionado.

## Limpeza: o que foi mantido deliberadamente

- `/demo`, `DashboardClient` e `demo-data` continuam porque formam o ambiente demonstrativo documentado.
- `state-machine.ts` e seus testes continuam porque documentam regras de transição; a integração de todas as transições ao fluxo operacional ainda é trabalho futuro.
- A tabela `BeneficiaryAccountLink` foi mantida porque já existe no banco e tem zero registros; removê-la exigiria uma migration destrutiva e não foi necessário.

## Pendências e limites

1. **Sem teste ponta a ponta autenticado:** a conexão Vercel desta sessão confirma o check de deployment, mas não permite consultar logs/variáveis nem operar o navegador autenticado da conta. O teste final de login e abertura de `/setup` precisa ser confirmado no próprio site.
2. **Sem lockfile npm:** o repositório ainda não contém `package-lock.json`. O npm foi estabilizado com `.npmrc` e versão 10.8.2, mas o lockfile deve ser gerado e versionado em uma etapa própria para congelar dependências transitivas.
3. **PR #1 não mesclado:** contém cinco migrations de evidências/revisão ainda não aplicadas no Neon, além de upload privado e scanner externo não configurados. Não mesclar até revisão, sincronização com `main`, aplicação controlada das migrations e teste do Blob privado/scanner.
4. **Produção jurídica/operacional:** KYC/IDV, armazenamento documental privado, scanner real, SMTP próprio, revisão jurídica, backups e recuperação continuam pendentes. O protótipo não deve receber documentos ou dados patrimoniais reais.

## Estado de segurança

Nenhuma conta, senha, estrutura, beneficiário ou registro foi apagado. Nenhuma migration destrutiva foi executada. O projeto Vercel existente não foi recriado.
