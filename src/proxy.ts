import { auth } from "@/lib/auth/server";

export default auth.middleware({
  loginUrl: "/auth/sign-in",
  publicRoutes: [
    "/",
    "/pricing",
    "/privacy-policy",
    "/terms-of-service",
    "/events",
    "/create-event",
    "/api/v1/events",
    "/api/v1/me",
    "/api/v1/organizers",
    "/api/v1/payments",
    "/api/v1/team/invitations",
    "/api/webhooks/paystack",
    "/api/webhooks/neon-auth",
    "/checkout/return",
    "/dashboard/team/accept",
    "/robots.txt",
    "/sitemap.xml",
    "/team/check-in",
    "/team/invitation-invalid",
    "/favicon-64.png",
    "/hadu-loader",
    "/hadu-brand-assets%20(1)",
    "/hadu-brand-assets%20(1)/3-symbol",
    "/icon.svg",
  ],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
