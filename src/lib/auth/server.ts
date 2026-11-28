import { createNeonAuth } from "@neon/auth/next/server";

const baseUrl = process.env.NEON_AUTH_BASE_URL;
const cookieSecret = process.env.NEON_AUTH_COOKIE_SECRET;

if (!baseUrl || !cookieSecret || cookieSecret.length < 32) {
  throw new Error("Configure NEON_AUTH_BASE_URL e NEON_AUTH_COOKIE_SECRET (mínimo de 32 caracteres).");
}

export const auth = createNeonAuth({
  baseUrl,
  cookies: {
    secret: cookieSecret,
    sessionDataTtl: 300,
    sameSite: "lax",
  },
  logLevel: process.env.NODE_ENV === "production" ? "warn" : "debug",
});
