import type { ClaimStatus } from "@prisma/client";

export type BeneficiaryClaimPresentation = {
  label: string;
  nextStep: string;
};

const presentations: Record<ClaimStatus, BeneficiaryClaimPresentation> = {
  REPORTED: {
    label: "Comunicação recebida",
    nextStep: "A comunicação foi registrada, mas ainda não comprova o falecimento e não autoriza qualquer transferência.",
  },
  CONTACT_PENDING: {
    label: "Contato pendente",
    nextStep: "A estrutura precisa confirmar o contato por um canal oficial e seguro.",
  },
  DOCUMENTS_PENDING: {
    label: "Documentos pendentes",
    nextStep: "Aguarde instruções para envio por um canal seguro. Não envie documentos por e-mail comum ou mensagens.",
  },
  IDENTITY_REVIEW: {
    label: "Verificação de identidade",
    nextStep: "A identidade e os documentos ainda precisam ser conferidos. O acesso à conta não substitui essa verificação.",
  },
  CONFIRMATION_PENDING: {
    label: "Confirmações independentes",
    nextStep: "O processo aguarda confirmações de pessoas distintas e autorizadas.",
  },
  CONTESTATION_WINDOW: {
    label: "Prazo de contestação",
    nextStep: "O prazo de contestação está em andamento. Uma contestação pode suspender o processo.",
  },
  SUSPENDED: {
    label: "Processo suspenso",
    nextStep: "Há uma contestação ou pendência que impede o avanço automático. É necessária revisão humana.",
  },
  HUMAN_REVIEW: {
    label: "Revisão humana",
    nextStep: "Uma pessoa autorizada precisa analisar as evidências e eventuais divergências.",
  },
  COMPLIANCE_REVIEW: {
    label: "Análise de conformidade",
    nextStep: "As regras fictícias das jurisdições envolvidas estão sendo avaliadas. O resultado não é parecer jurídico real.",
  },
  NEEDS_DOCUMENTS: {
    label: "Documentos adicionais",
    nextStep: "A análise identificou informações faltantes. Aguarde uma solicitação formal pelo canal oficial da estrutura.",
  },
  APPROVED: {
    label: "Análise demonstrativa aprovada",
    nextStep: "A aprovação registrada no protótipo não autoriza pagamento ou transferência. Ainda são necessárias validação humana e autorização do custodiante.",
  },
  REJECTED: {
    label: "Não aprovado",
    nextStep: "A reivindicação não avançou. Procure a estrutura por um canal oficial para solicitar a justificativa e conhecer o procedimento de revisão.",
  },
  AWAITING_CHOICE: {
    label: "Aguardando escolha",
    nextStep: "Portabilidade e resgate são alternativas previstas, mas a escolha só deve ser habilitada após validação jurídica, documental e operacional.",
  },
  EXECUTION_PENDING: {
    label: "Execução pendente",
    nextStep: "A operação ainda não foi executada. Nenhum ativo deve ser considerado transferido neste estado.",
  },
  EXECUTED: {
    label: "Execução registrada",
    nextStep: "O protótipo registrou a execução. Confirme a liquidação diretamente com a instituição custodiante.",
  },
  CLOSED: {
    label: "Processo encerrado",
    nextStep: "Este processo está encerrado. Para esclarecimentos, procure a estrutura pelo canal oficial.",
  },
};

export function getBeneficiaryClaimPresentation(status: ClaimStatus) {
  return presentations[status];
}
