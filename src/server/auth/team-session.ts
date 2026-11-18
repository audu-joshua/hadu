import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

export const TEAM_SESSION_COOKIE = "hadu-team-session";

export type TeamSession = {
  eventId: string;
  memberId: string;
};

function getTeamSessionSecret() {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("NEON_AUTH_COOKIE_SECRET is required for team invitations.");
  }
  return new TextEncoder().encode(secret);
}

export async function createTeamSession(
  session: TeamSession,
  expiresAt: Date,
) {
  const maxAge = Math.floor((expiresAt.getTime() - Date.now()) / 1000);
  if (maxAge <= 0) {
    throw new Error("The event team access has expired.");
  }
  const token = await new SignJWT({ eventId: session.eventId, memberId: session.memberId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(getTeamSessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(TEAM_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  });
}

export async function getTeamSession(): Promise<TeamSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(TEAM_SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getTeamSessionSecret());
    if (
      typeof payload.eventId !== "string" ||
      typeof payload.memberId !== "string"
    ) {
      return null;
    }
    return { eventId: payload.eventId, memberId: payload.memberId };
  } catch {
    return null;
  }
}
