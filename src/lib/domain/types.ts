export type JurisdictionCode = "AURORA" | "BOREAL";
export type OpinionStatus = "APPROVED" | "NEEDS_DOCUMENTS" | "SUSPENDED" | "PENDING_HUMAN_REVIEW" | "REJECTED";

export type ComplianceInput = {
  structureJurisdiction: JurisdictionCode;
  beneficiaryJurisdiction: JurisdictionCode;
  beneficiaryAge: number;
  documents: {
    deathCertificate: boolean;
    identity: boolean;
    relationship: boolean;
    guardianOrCustodian: boolean;
  };
  confirmations: { witnessId: string; confirmed: boolean }[];
  contested: boolean;
  analystApproved: boolean;
  approvedCustodian: boolean;
};

export type ComplianceRuleContext = {
  structure: { version: string; rules: import("./rule-schema").JurisdictionRules };
  beneficiary: { version: string; rules: import("./rule-schema").JurisdictionRules };
};

export type ComplianceResult = {
  status: OpinionStatus;
  ruleVersions: string[];
  distinctConfirmations: number;
  requiredConfirmations: number;
  requiredTrustedWitnessPool: number;
  contestationDays: number;
  reasons: string[];
  permittedDestinations: Array<"PORTABILITY" | "RESCUE">;
  requiresHumanReview: boolean;
};
