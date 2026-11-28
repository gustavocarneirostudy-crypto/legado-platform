import { afterEach, describe, expect, it, vi } from "vitest";
import { isPrivateEvidenceStorageConfigured } from "@/lib/storage/vercel-blob";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("private evidence storage configuration", () => {
  it("fails closed when the explicit private mode is absent", () => {
    vi.stubEnv("BLOB_STORE_ID", "store_test");
    vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "public-key");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "read-write-token");
    vi.stubEnv("EVIDENCE_BLOB_ACCESS_MODE", "");
    expect(isPrivateEvidenceStorageConfigured()).toBe(false);
  });

  it("accepts a connected Vercel OIDC store without requiring a runtime token env var", () => {
    vi.stubEnv("BLOB_STORE_ID", "store_test");
    vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "public-key");
    vi.stubEnv("EVIDENCE_BLOB_ACCESS_MODE", "private");
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_OIDC_TOKEN", "");
    expect(isPrivateEvidenceStorageConfigured()).toBe(true);
  });

  it("accepts the OIDC token attached to the request context", () => {
    vi.stubEnv("BLOB_STORE_ID", "store_test");
    vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "public-key");
    vi.stubEnv("EVIDENCE_BLOB_ACCESS_MODE", "private");
    vi.stubEnv("VERCEL", "");
    const request = new Request("https://legado.example.test/api/evidence/upload", {
      headers: { "x-vercel-oidc-token": "short-lived-oidc-token" },
    });
    expect(isPrivateEvidenceStorageConfigured(request)).toBe(true);
  });

  it("accepts a local read-write token only when a store ID and callback key exist", () => {
    vi.stubEnv("BLOB_STORE_ID", "store_test");
    vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "public-key");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "local-secret");
    vi.stubEnv("EVIDENCE_BLOB_ACCESS_MODE", "private");
    vi.stubEnv("VERCEL", "");
    expect(isPrivateEvidenceStorageConfigured()).toBe(true);
  });

  it("rejects an OIDC environment without an explicit connected store or callback key", () => {
    vi.stubEnv("BLOB_STORE_ID", "");
    vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "public-key");
    vi.stubEnv("EVIDENCE_BLOB_ACCESS_MODE", "private");
    vi.stubEnv("VERCEL", "1");
    expect(isPrivateEvidenceStorageConfigured()).toBe(false);

    vi.stubEnv("BLOB_STORE_ID", "store_test");
    vi.stubEnv("BLOB_WEBHOOK_PUBLIC_KEY", "");
    expect(isPrivateEvidenceStorageConfigured()).toBe(false);
  });
});
