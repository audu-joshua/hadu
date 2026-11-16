import { auth } from "@/lib/auth/server";
import {
  attemptEmailNotification,
  sendWelcomeEmail,
} from "@/server/email/notifications";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return Response.json(
      { error: { code: "ORIGIN_NOT_ALLOWED", message: "This request origin is not allowed." } },
      { status: 403 },
    );
  }

  const { data, error } = await auth.getSession();
  if (error) {
    console.error("Could not verify session before welcome email delivery.", error);
    return Response.json(
      { error: { code: "SESSION_UNAVAILABLE", message: "We could not verify your account session." } },
      { status: 503 },
    );
  }

  const user = data?.user;
  if (!user) {
    return Response.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in to continue." } },
      { status: 401 },
    );
  }
  if (!user.emailVerified) {
    return Response.json(
      { error: { code: "EMAIL_NOT_VERIFIED", message: "Verify your email before continuing." } },
      { status: 403 },
    );
  }

  await attemptEmailNotification("verified-account-welcome", () =>
    sendWelcomeEmail(user.email, user.name, user.id),
  );

  return Response.json({ data: { sent: true }, meta: { version: "v1" } });
}
