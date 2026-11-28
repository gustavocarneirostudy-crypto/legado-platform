# Plano de testes — LEGADO 0.1

## Designações
- Percentuais totalizam exatamente 100%.
- Soma abaixo ou acima de 100% é rejeitada.
- Beneficiário duplicado é rejeitado.
- Percentual zero, negativo, não finito ou acima de 100% é rejeitado.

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

## Integração contínua
O workflow GitHub Actions executa geração/validação do Prisma Client, auditoria de dependências, verificação TypeScript, testes unitários e build de produção.
