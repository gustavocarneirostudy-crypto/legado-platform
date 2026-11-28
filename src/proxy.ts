import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: ["/auth/sign-in", "/auth/sign-up", "/auth/verify-email"],
});

export const config = {
  matcher: [
    "/",
    "/beneficiaries/:path*",
    "/cases/:path*",
    "/jurisdictions/:path*",
    "/audit/:path*",
    "/api/beneficiaries/:path*",
    "/api/cases/:path*",
  ],
};
