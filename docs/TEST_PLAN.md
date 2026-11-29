# Plano de testes — LEGADO 0.1

## Designações
- Percentuais totalizam exatamente 100%.
- Soma abaixo ou acima de 100% é rejeitada.
- Beneficiário duplicado é rejeitado.
- Percentual zero, negativo, não finito ou acima de 100% é rejeitado.
- Percentuais com mais de duas casas decimais são rejeitados.
- Soma de 99,99% ou 100,01% é rejeitada; somente 100,00% exatos em centésimos é aceito.

## Identidade, testemunhas e compliance
- Duas confirmações da mesma testemunha contam como uma.
- Duas testemunhas distintas satisfazem o mínimo fictício.
- Documentação ausente mantém a solicitação pendente.
- Beneficiário menor exige evidência de representante/custódia.
- Contestação suspende a execução.
- Boreal exige revisão humana e custodiante aprovado para não residente.

## Máquina de estados
- Transições fora do fluxo são rejeitadas.
- Contestação leva à suspensão.
- Execução não pode ocorrer antes de aprovação e escolha.
- Execução concluída não pode ser executada novamente.

## Resgate
- Aurora aplica 3% antes de 12 meses.
- Boreal aplica 5% antes de 18 meses e 1% depois desse período até o vencimento.
- No vencimento, a penalidade é 0%.
- Valores negativos e taxas fora do intervalo de 0% a 100% são rejeitados.

## Autenticação e roteamento inicial
- Qualquer conta autenticada sem perfil de titular deve ir diretamente para /setup, independentemente de outros vínculos.
- Portais de beneficiário e testemunha são acessados por links explícitos; eles nunca substituem o primeiro cadastro da estrutura.
- Conta com perfil de titular permanece no workspace do titular.

## Auditoria e concorrência
- Locks transacionais retornam valor legível pelo Prisma e usam namespace/64 bits.
- Escritas concorrentes do mesmo ator não bifurcam a cadeia SHA-256.
- Eventos sem ator, hashes alterados ou links anteriores quebrados invalidam a cadeia.

## Valores monetários
- Valor de referência do titular rejeita mais de duas casas decimais.
- Valor bruto de simulação de resgate rejeita mais de duas casas decimais.

## Seed e dados demonstrativos
- O seed de Aurora/Boreal é permitido em desenvolvimento.
- O seed é bloqueado em produção, salvo autorização explícita via `ALLOW_DEMO_SEED=true`.

## Integração contínua
O workflow GitHub Actions executa geração/validação do Prisma Client, auditoria de dependências, verificação TypeScript, testes unitários e build de produção.
