export function isPrivateEvidenceStorageConfigured(request?: Request): boolean {
  const storeConnected = Boolean(process.env.BLOB_STORE_ID);
  const hasOidcAuthentication = Boolean(
    storeConnected &&
    (
      process.env.VERCEL_OIDC_TOKEN ||
      request?.headers.get("x-vercel-oidc-token") ||
      process.env.VERCEL === "1"
    ),
  );
  const hasReadWriteToken = Boolean(
    storeConnected && process.env.BLOB_READ_WRITE_TOKEN,
  );
  const explicitlyPrivate = process.env.EVIDENCE_BLOB_ACCESS_MODE === "private";

  return Boolean(
    explicitlyPrivate &&
    storeConnected &&
    process.env.BLOB_WEBHOOK_PUBLIC_KEY &&
    (hasOidcAuthentication || hasReadWriteToken),
  );
}
