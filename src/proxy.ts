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
    "/api/webhooks/paystack",
    "/api/webhooks/neon-auth",
    "/checkout/return",
    "/robots.txt",
    "/sitemap.xml",
    "/hadu-loader",
    "/hadu-brand-assets%20(1)",
    "/hadu-brand-assets%20(1)/3-symbol",
    "/icon.svg",
  ],
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
