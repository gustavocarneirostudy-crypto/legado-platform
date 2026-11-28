import { describe, expect, it } from "vitest";
import {
  createBeneficiaryInstructions,
  matchExistingBeneficiary,
  normalizeBeneficiaryEmail,
  readBeneficiarySnapshot,
} from "@/lib/domain/beneficiary-identity";

const candidate = {
  id: "beneficiary-1",
  fullName: "Maria da Silva",
  email: "maria@example.com",
  jurisdiction: "AURORA" as const,
  dateOfBirth: new Date("1985-04-12T00:00:00.000Z"),
};

describe("beneficiary identity matching", () => {
  it("normalizes e-mails sem diferenciar maiúsculas", () => {
    expect(normalizeBeneficiaryEmail("  MARIA@EXAMPLE.COM ")).toBe("maria@example.com");
  });

  it("reuses the same beneficiary by verified contact e-mail", () => {
    expect(matchExistingBeneficiary(
      { fullName: "Maria Silva", email: "MARIA@example.com", jurisdiction: "BOREAL" },
      [candidate],
    )).toEqual({ status: "matched", beneficiaryId: "beneficiary-1" });
  });

  it("reuses by name, jurisdiction and date of birth when e-mail changes", () => {
    expect(matchExistingBeneficiary(
      {
        fullName: "Maria da Silva",
        email: "novo@example.com",
        jurisdiction: "AURORA",
        dateOfBirth: "1985-04-12",
      },
      [candidate],
    )).toEqual({ status: "matched", beneficiaryId: "beneficiary-1" });
  });

  it("does not merge two people with the same name when the match is ambiguous", () => {
    const second = { ...candidate, id: "beneficiary-2", email: "other@example.com" };
    expect(matchExistingBeneficiary(
      { fullName: "Maria da Silva", jurisdiction: "AURORA" },
      [candidate, second],
    )).toEqual({ status: "ambiguous" });
  });

  it("rejects an e-mail match that conflicts with date of birth", () => {
    expect(matchExistingBeneficiary(
      {
        fullName: "Maria da Silva",
        email: "maria@example.com",
        jurisdiction: "AURORA",
        dateOfBirth: "1990-01-01",
      },
      [candidate],
    )).toEqual({ status: "ambiguous" });
  });

  it("creates a new identity when there is no safe match", () => {
    expect(matchExistingBeneficiary(
      { fullName: "Ana Souza", email: "ana@example.com", jurisdiction: "BOREAL" },
      [candidate],
    )).toEqual({ status: "new" });
  });
});

describe("beneficiary version snapshots", () => {
  it("stores the version-specific identity data without mutating the identity record", () => {
    expect(createBeneficiaryInstructions({
      fullName: "  Maria da Silva ",
      email: " MARIA@EXAMPLE.COM ",
      phone: " 11999990000 ",
      jurisdiction: "AURORA",
      dateOfBirth: "1985-04-12",
      relationship: " filha ",
    })).toEqual({
      relationship: "filha",
      identitySnapshot: {
        fullName: "Maria da Silva",
        email: "maria@example.com",
        phone: "11999990000",
        jurisdiction: "AURORA",
        dateOfBirth: "1985-04-12",
      },
    });
  });

  it("reads a stored snapshot and supports records created before snapshots existed", () => {
    const fallback = {
      fullName: "Maria antiga",
      email: "antigo@example.com",
      phone: null,
      jurisdiction: "AURORA" as const,
      dateOfBirth: null,
      relationship: null,
    };
    expect(readBeneficiarySnapshot({
      relationship: "filha",
      identitySnapshot: {
        fullName: "Maria atual",
        email: "atual@example.com",
        phone: null,
        jurisdiction: "BOREAL",
        dateOfBirth: "1985-04-12",
      },
    }, fallback)).toEqual({
      fullName: "Maria atual",
      email: "atual@example.com",
      phone: null,
      jurisdiction: "BOREAL",
      dateOfBirth: "1985-04-12",
      relationship: "filha",
    });
    expect(readBeneficiarySnapshot({ relationship: "filha" }, fallback)).toEqual({
      ...fallback,
      relationship: "filha",
    });
  });
});
