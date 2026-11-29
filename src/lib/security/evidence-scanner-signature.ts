import { createHmac, timingSafeEqual } from "node:crypto";

export const EVIDENCE_SCANNER_MAX_CLOCK_SKEW_SECONDS = 300;

export type EvidenceScannerSignatureInput = {
  rawBody: string;
  timestamp: string | null;
  signature: string | null;
  secret: string | undefined;
  nowMs?: number;
};

/**
 * Verify HMAC-SHA256 over "<unix-seconds>.<raw-body>".
 * The caller must pass the exact unmodified request body.
 */
export function verifyEvidenceScannerSignature(
  input: EvidenceScannerSignatureInput,
): boolean {
  const { rawBody, timestamp, signature, secret, nowMs = Date.now() } = input;

  if (!secret || Buffer.byteLength(secret, "utf8") < 32) return false;
  if (!timestamp || !/^\d{10}$/.test(timestamp)) return false;
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;

  const timestampSeconds = Number(timestamp);
  const nowSeconds = Math.floor(nowMs / 1000);
  if (!Number.isSafeInteger(timestampSeconds)) return false;
  if (Math.abs(nowSeconds - timestampSeconds) > EVIDENCE_SCANNER_MAX_CLOCK_SKEW_SECONDS) {
    return false;
  }

  const expected = createHmac("sha256", secret)
    .update(timestamp)
    .update(".")
    .update(rawBody, "utf8")
    .digest();
  const supplied = Buffer.from(signature, "hex");

  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
