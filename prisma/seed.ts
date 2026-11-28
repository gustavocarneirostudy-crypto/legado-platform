import "dotenv/config";
import { PrismaClient, JurisdictionCode } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL ?? "postgresql://demo:demo@127.0.0.1:5432/legado",
});
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.jurisdiction.upsert({
    where: { code: JurisdictionCode.AURORA },
    update: { name: "Aurora" },
    create: {
      code: JurisdictionCode.AURORA,
      name: "Aurora",
      ruleVersions: {
        create: {
          version: "AURORA-2026.1",
          effectiveAt: new Date("2026-01-01T00:00:00.000Z"),
          rules: {
            confirmations: 2,
            trustedWitnessPool: 3,
            contestationDays: 10,
            minorsRequireCustody: true,
            directAdultReceipt: true,
            nonResidentCustodian: false,
          },
        },
      },
    },
  });

  await prisma.jurisdiction.upsert({
    where: { code: JurisdictionCode.BOREAL },
    update: { name: "Boreal" },
    create: {
      code: JurisdictionCode.BOREAL,
      name: "Boreal",
      ruleVersions: {
        create: {
          version: "BOREAL-2026.1",
          effectiveAt: new Date("2026-01-01T00:00:00.000Z"),
          rules: {
            confirmations: 2,
            trustedWitnessPool: 3,
            contestationDays: 15,
            analystReviewRequired: true,
            minorsRequireCustody: true,
            nonResidentCustodian: true,
          },
        },
      },
    },
  });

  console.log("Jurisdições fictícias Aurora e Boreal preparadas.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => prisma.$disconnect());
