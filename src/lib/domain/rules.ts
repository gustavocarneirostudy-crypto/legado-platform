import type { ComplianceInput, ComplianceResult, ComplianceRuleContext, JurisdictionCode } from "./types";
import type { JurisdictionRules } from "./rule-schema";

const DEFAULT_RULES: Record<JurisdictionCode, { version: string; rules: JurisdictionRules }> = {
  AURORA: {
    version: "AURORA-2026.1",
    rules: {
      confirmations: 2,
      trustedWitnessPool: 3,
      contestationDays: 10,
      minorsRequireCustody: true,
      directAdultReceipt: true,
      nonResidentCustodian: false,
      analystReviewRequired: false,
    },
  },
  BOREAL: {
    version: "BOREAL-2026.1",
    rules: {
      confirmations: 2,
      trustedWitnessPool: 3,
      contestationDays: 15,
      minorsRequireCustody: true,
      directAdultReceipt: true,
      nonResidentCustodian: true,
      analystReviewRequired: true,
    },
  },
};

/** Motor determinístico. A produção deve fornecer as versões carregadas do banco. */
export function evaluateCompliance(
  input: ComplianceInput,
  context?: ComplianceRuleContext,
): ComplianceResult {
  const structure = context?.structure ?? DEFAULT_RULES[input.structureJurisdiction];
  const beneficiary = context?.beneficiary ?? DEFAULT_RULES[input.beneficiaryJurisdiction];
  const reasons: string[] = [];
  const distinctConfirmations = new Set(
    input.confirmations.filter((item) => item.confirmed).map((item) => item.witnessId),
  ).size;
  const requiredConfirmations = Math.max(
    structure.rules.confirmations,
    beneficiary.rules.confirmations,
  );
  const requiredTrustedWitnessPool = Math.max(
    structure.rules.trustedWitnessPool,
    beneficiary.rules.trustedWitnessPool,
  );
  const contestationDays = Math.max(
    structure.rules.contestationDays,
    beneficiary.rules.contestationDays,
  );
  const minorRequiresCustody =
    input.beneficiaryAge < 18 &&
    (structure.rules.minorsRequireCustody || beneficiary.rules.minorsRequireCustody);
  const nonResidentCustodianRequired =
    structure.rules.nonResidentCustodian &&
    input.beneficiaryJurisdiction !== input.structureJurisdiction;
  const requiresHumanReview =
    structure.rules.analystReviewRequired ||
    beneficiary.rules.analystReviewRequired ||
    minorRequiresCustody ||
    input.contested;
  const directReceiptAllowed =
    input.beneficiaryAge >= 18 &&
    structure.rules.directAdultReceipt &&
    beneficiary.rules.directAdultReceipt &&
    !nonResidentCustodianRequired;

  const result = (status: ComplianceResult["status"]): ComplianceResult => ({
    status,
    ruleVersions: [structure.version, beneficiary.version],
    distinctConfirmations,
    requiredConfirmations,
    requiredTrustedWitnessPool,
    contestationDays,
    reasons,
    permittedDestinations:
      status === "APPROVED"
        ? directReceiptAllowed
          ? ["PORTABILITY", "RESCUE"]
          : ["PORTABILITY"]
        : [],
    requiresHumanReview,
  });

  if (!input.documents.deathCertificate || !input.documents.identity || !input.documents.relationship) {
    reasons.push("Documentação obrigatória incompleta: óbito, identidade e vínculo.");
    return result("NEEDS_DOCUMENTS");
  }
  if (minorRequiresCustody && !input.documents.guardianOrCustodian) {
    reasons.push("Beneficiário menor: falta comprovação do representante ou da custódia protegida.");
    return result("NEEDS_DOCUMENTS");
  }
  if (distinctConfirmations < requiredConfirmations) {
    reasons.push(
      `São necessárias ${requiredConfirmations} confirmações independentes; recebidas: ${distinctConfirmations}.`,
    );
    return result("NEEDS_DOCUMENTS");
  }
  if (input.contested) {
    reasons.push("Existe contestação em aberto. A execução permanece suspensa até decisão humana.");
    return result("SUSPENDED");
  }
  if (nonResidentCustodianRequired && !input.approvedCustodian) {
    reasons.push("A jurisdição da estrutura exige custodiante aprovado para beneficiário não residente.");
    return result("NEEDS_DOCUMENTS");
  }
  if (requiresHumanReview && !input.analystApproved) {
    reasons.push("Revisão humana obrigatória ainda não concluída.");
    return result("PENDING_HUMAN_REVIEW");
  }

  if (minorRequiresCustody) {
    reasons.push("A parcela deve seguir por portabilidade para custódia protegida; recebimento direto pelo menor não é permitido.");
  } else if (nonResidentCustodianRequired) {
    reasons.push("A portabilidade deve ocorrer por custodiante aprovado.");
  } else {
    reasons.push("Documentação e requisitos fictícios versionados atendidos.");
  }

  return result("APPROVED");
}
