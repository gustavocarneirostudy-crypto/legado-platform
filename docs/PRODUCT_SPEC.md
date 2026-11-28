# LEGADO — Especificação do produto

## Problema
O processo sucessório de posições de investimento pode exigir comunicação, comprovação de identidade e vínculo, análise de regras em diferentes jurisdições, contestação e escolha do destino. O LEGADO organiza essas etapas em um fluxo auditável.

## Usuários
- **Titular:** cria e revisa designações e instruções.
- **Beneficiário:** recebe comunicação discreta, inicia solicitação e apresenta evidências.
- **Testemunha:** confirma fatos em fluxo independente.
- **Analista:** revisa exceções e emite parecer.
- **Auditor:** consulta eventos e integridade dos registros.

## Fluxo principal
1. Titular mantém versão ativa de designações.
2. Estrutura registra evento sucessório por canal autorizado.
3. Sistema congela a versão de designação associada ao caso.
4. Beneficiários são contatados sem revelar dados financeiros na primeira mensagem.
5. Cada beneficiário inicia solicitação individual.
6. Documentos e identidade são verificados; o protótipo usa evidências sintéticas.
7. Duas testemunhas distintas confirmam o evento.
8. Prazo fictício de contestação é observado.
9. Motor avalia regras versionadas da estrutura e do beneficiário.
10. Analista trata exceções, conflitos e pareceres que exigem revisão.
11. Após aprovação, beneficiário escolhe portabilidade ou resgate.
12. Execução simulada é idempotente e registrada na auditoria.

## Princípios
- Nenhuma transferência automática por mera inatividade.
- Nenhuma execução enquanto houver contestação pendente.
- Cada beneficiário possui solicitação própria.
- Versão de designação usada pelo caso é preservada.
- Autenticação documental não equivale a reconhecimento de direito sucessório.
- Dados pessoais e documentos não são publicados em blockchain ou logs públicos.
