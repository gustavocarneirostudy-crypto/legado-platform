import "dotenv/config";
import { PrismaClient, JurisdictionCode } from "@prisma/client";

const prisma = new PrismaClient();

const ruleDefinitions = {
  AURORA: {
    name: "Aurora",
    version: "AURORA-2026.1",
    effectiveAt: new Date("2026-01-01T00:00:00.000Z"),
    rules: {
      confirmations: 2,
      trustedWitnessPool: 3,
      contestationDays: 10,
      minorsRequireCustody: true,
      directAdultReceipt: true,
      nonResidentCustodian: false,
      analystReviewRequired: false,
      rescuePenalty: {
        maturedRate: 0,
        tiers: [
          { minMonths: 0, maxMonthsExclusive: 12, rate: 0.03 },
          { minMonths: 12, maxMonthsExclusive: null, rate: 0 },
        ],
      },
    },
  },
  BOREAL: {
    name: "Boreal",
    version: "BOREAL-2026.1",
    effectiveAt: new Date("2026-01-01T00:00:00.000Z"),
    rules: {
      confirmations: 2,
      trustedWitnessPool: 3,
      contestationDays: 15,
      analystReviewRequired: true,
      minorsRequireCustody: true,
      directAdultReceipt: true,
      nonResidentCustodian: true,
      rescuePenalty: {
        maturedRate: 0,
        tiers: [
          { minMonths: 0, maxMonthsExclusive: 18, rate: 0.05 },
          { minMonths: 18, maxMonthsExclusive: null, rate: 0.01 },
        ],
      },
    },
  },
} as const;

async function seedJurisdiction(code: JurisdictionCode) {
  const definition = ruleDefinitions[code];
  const jurisdiction = await prisma.jurisdiction.upsert({
    where: { code },
    update: { name: definition.name },
    create: { code, name: definition.name },
  });

  await prisma.ruleVersion.upsert({
    where: {
      jurisdictionId_version: {
        jurisdictionId: jurisdiction.id,
        version: definition.version,
      },
    },
    update: { rules: definition.rules, effectiveAt: definition.effectiveAt },
    create: {
      jurisdictionId: jurisdiction.id,
      version: definition.version,
      rules: definition.rules,
      effectiveAt: definition.effectiveAt,
    },
  });
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("Seed de jurisdições fictícias bloqueado em produção. Use ALLOW_DEMO_SEED=true somente em uma execução deliberada e aprovada.");
  }

  await seedJurisdiction(JurisdictionCode.AURORA);
  await seedJurisdiction(JurisdictionCode.BOREAL);
  console.log("Jurisdições fictícias Aurora e Boreal preparadas.");
}

main()
  .catch((error) => {
    console.error("Falha ao preparar as jurisdições demonstrativas:", error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
