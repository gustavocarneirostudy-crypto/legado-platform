import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  EVIDENCE_SCANNER_MAX_CLOCK_SKEW_SECONDS,
  verifyEvidenceScannerSignature,
} from "@/lib/security/evidence-scanner-signature";

const secret = "test-only-secret-with-at-least-thirty-two-bytes";
const nowMs = Date.UTC(2026, 10, 28, 22, 45, 0);
const timestamp = String(Math.floor(nowMs / 1000));
const rawBody = JSON.stringify({
  eventId: "3e30e0ce-b8d9-4a18-9d11-46cbbf6b4e13",
  evidenceId: "evidence_123",
  scanner: "clamav",
  result: "CLEAN",
  sha256: "a".repeat(64),
  scannedAt: "2026-11-28T22:44:00.000Z",
});

function sign(body: string, signedTimestamp = timestamp, signingSecret = secret) {
  return createHmac("sha256", signingSecret)
    .update(signedTimestamp)
    .update(".")
    .update(body, "utf8")
    .digest("hex");
}

describe("evidence scanner webhook signature", () => {
  it("accepts a valid HMAC for the exact raw body and fresh timestamp", () => {
    expect(verifyEvidenceScannerSignature({
      rawBody, timestamp, signature: sign(rawBody), secret, nowMs,
    })).toBe(true);
  });

  it("rejects a body changed after signing", () => {
    expect(verifyEvidenceScannerSignature({
      rawBody: rawBody + " ", timestamp, signature: sign(rawBody), secret, nowMs,
    })).toBe(false);
  });

  it("rejects an incorrect signature", () => {
    expect(verifyEvidenceScannerSignature({
      rawBody, timestamp, signature: "0".repeat(64), secret, nowMs,
    })).toBe(false);
  });

  it("rejects a stale timestamp beyond the allowed clock skew", () => {
    const staleTimestamp = String(
      Math.floor(nowMs / 1000) - EVIDENCE_SCANNER_MAX_CLOCK_SKEW_SECONDS - 1,
    );
    expect(verifyEvidenceScannerSignature({
      rawBody, timestamp: staleTimestamp, signature: sign(rawBody, staleTimestamp), secret, nowMs,
    })).toBe(false);
  });

  it("rejects malformed timestamps, signatures, and short secrets", () => {
    expect(verifyEvidenceScannerSignature({
      rawBody, timestamp: "yesterday", signature: sign(rawBody), secret, nowMs,
    })).toBe(false);
    expect(verifyEvidenceScannerSignature({
      rawBody, timestamp, signature: "not-a-signature", secret, nowMs,
    })).toBe(false);
    expect(verifyEvidenceScannerSignature({
      rawBody, timestamp, signature: sign(rawBody), secret: "too-short", nowMs,
    })).toBe(false);
  });

  it("rejects timestamps too far in the future", () => {
    const futureTimestamp = String(
      Math.floor(nowMs / 1000) + EVIDENCE_SCANNER_MAX_CLOCK_SKEW_SECONDS + 1,
    );
    expect(verifyEvidenceScannerSignature({
      rawBody, timestamp: futureTimestamp, signature: sign(rawBody, futureTimestamp), secret, nowMs,
    })).toBe(false);
  });
});
