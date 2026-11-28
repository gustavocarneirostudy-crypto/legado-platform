export function isPrivateEvidenceStorageConfigured(): boolean {
  const hasOidcCredentials = Boolean(
    process.env.BLOB_STORE_ID && process.env.VERCEL_OIDC_TOKEN,
  );
  const hasReadWriteToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN);

  return Boolean(
    process.env.BLOB_WEBHOOK_PUBLIC_KEY &&
    (hasOidcCredentials || hasReadWriteToken),
  );
}
