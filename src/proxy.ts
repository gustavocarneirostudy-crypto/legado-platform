import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: ["/auth/sign-in", "/auth/sign-up", "/auth/verify-email"],
});

export const config = {
  matcher: [
    "/",
    "/setup/:path*",
    "/beneficiaries/:path*",
    "/witnesses/:path*",
    "/witness/:path*",
    "/demo/:path*",
    "/cases/:path*",
    "/jurisdictions/:path*",
    "/audit/:path*",
    "/api/holder/:path*",
    "/api/designations/:path*",
    "/api/beneficiaries/:path*",
    "/api/witnesses/:path*",
    "/api/witness/:path*",
    "/api/audit/:path*",
    "/api/compliance/:path*",
    "/api/jurisdictions/:path*",
    "/api/rescue/:path*",
    "/api/cases/:path*",
  ],
};
