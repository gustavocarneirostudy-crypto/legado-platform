import { describe, expect, it } from "vitest";
import { evaluateCompliance } from "@/lib/domain/rules";
import type { ComplianceInput, ComplianceRuleContext } from "@/lib/domain/types";

const base: ComplianceInput = {
  structureJurisdiction: "AURORA",
  beneficiaryJurisdiction: "AURORA",
  beneficiaryAge: 35,
  documents: {
    deathCertificate: true,
    identity: true,
    relationship: true,
    guardianOrCustodian: false,
  },
  confirmations: [
    { witnessId: "w1", confirmed: true },
    { witnessId: "w2", confirmed: true },
  ],
  contested: false,
  analystApproved: false,
  approvedCustodian: false,
};

const context: ComplianceRuleContext = {
  structure: {
    version: "AURORA-2027.1",
    rules: {
      confirmations: 3,
      trustedWitnessPool: 4,
      contestationDays: 20,
      minorsRequireCustody: true,
      directAdultReceipt: false,
      nonResidentCustodian: false,
      analystReviewRequired: false,
    },
  },
  beneficiary: {
    version: "BOREAL-2027.2",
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

describe("evaluateCompliance", () => {
  it("aprova adulto em Aurora com documentos e duas testemunhas distintas", () => {
    expect(evaluateCompliance(base).status).toBe("APPROVED");
  });

  it("não conta duas confirmações da mesma pessoa como independentes", () => {
    const result = evaluateCompliance({
      ...base,
      confirmations: [
        { witnessId: "w1", confirmed: true },
        { witnessId: "w1", confirmed: true },
      ],
    });
    expect(result.status).toBe("NEEDS_DOCUMENTS");
    expect(result.distinctConfirmations).toBe(1);
  });

  it("suspende quando existe contestação", () => {
    expect(evaluateCompliance({ ...base, contested: true }).status).toBe("SUSPENDED");
  });

  it("exige custódia para beneficiário menor", () => {
    expect(evaluateCompliance({ ...base, beneficiaryAge: 16 }).status).toBe("NEEDS_DOCUMENTS");
  });

  it("exige revisão humana em Boreal", () => {
    const result = evaluateCompliance({
      ...base,
      structureJurisdiction: "BOREAL",
      beneficiaryJurisdiction: "BOREAL",
    });
    expect(result.status).toBe("PENDING_HUMAN_REVIEW");
  });

  it("exige custodiante aprovado para não residente de estrutura Boreal", () => {
    const result = evaluateCompliance({
      ...base,
      structureJurisdiction: "BOREAL",
      beneficiaryJurisdiction: "AURORA",
      analystApproved: true,
    });
    expect(result.status).toBe("NEEDS_DOCUMENTS");
  });

  it("usa as versões e o maior requisito de confirmações vindos do banco", () => {
    const result = evaluateCompliance(base, context);
    expect(result.ruleVersions).toEqual(["AURORA-2027.1", "BOREAL-2027.2"]);
    expect(result.requiredConfirmations).toBe(3);
    expect(result.status).toBe("NEEDS_DOCUMENTS");
  });

  it("permite avaliação quando todas as confirmações exigidas pela versão estão presentes", () => {
    const result = evaluateCompliance({
      ...base,
      confirmations: [
        { witnessId: "w1", confirmed: true },
        { witnessId: "w2", confirmed: true },
        { witnessId: "w3", confirmed: true },
      ],
      analystApproved: true,
    }, context);
    expect(result.status).toBe("APPROVED");
    expect(result.permittedDestinations).toEqual(["PORTABILITY"]);
  });

  it("limita o destino quando a regra não permite recebimento direto", () => {
    const result = evaluateCompliance({
      ...base,
      confirmations: [
        { witnessId: "w1", confirmed: true },
        { witnessId: "w2", confirmed: true },
        { witnessId: "w3", confirmed: true },
      ],
      analystApproved: true,
    }, context);
    expect(result.permittedDestinations).toEqual(["PORTABILITY"]);
  });
});
