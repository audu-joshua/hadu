import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { errors as joseErrors, createRemoteJWKSet, jwtVerify } from "jose";
import {
  organizerMemberRoleEnum,
  organizerMembers,
  organizers,
  platformAdmins,
} from "@/server/db/schema";
import { getDatabase } from "@/server/db";
import { auth } from "@/lib/auth/server";

export const INITIAL_PLATFORM_ADMIN_EMAIL = "empire4josh@gmail.com";

export type OrganizerMemberRole =
  (typeof organizerMemberRoleEnum.enumValues)[number];

export type OrganizerMembershipSummary = {
  organizerId: string;
  organizerSlug: string;
  organizerName: string;
  organizerContactPhone: string | null;
  organizerStatus: string;
  organizerReviewNote: string | null;
  role: OrganizerMemberRole;
};

let remoteJwks: ReturnType<typeof createRemoteJWKSet> | undefined;

export async function getCurrentUser() {
  const { data, error } = await auth.getSession();
  if (error) {
    throw new Error("Unable to read the current authentication session.", {
      cause: error,
    });
  }

  return data?.user ?? null;
}

export async function isPlatformAdmin(userId: string) {
  const [admin] = await getDatabase()
    .select({ userId: platformAdmins.userId })
    .from(platformAdmins)
    .where(eq(platformAdmins.userId, userId))
    .limit(1);

  return Boolean(admin);
}

export function isInitialPlatformAdminEmail(email: string) {
  return email.trim().toLowerCase() === INITIAL_PLATFORM_ADMIN_EMAIL;
}

export async function getRequestUser(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization) {
    return getCurrentUser();
  }

  const match = /^Bearer\s+(\S+)$/i.exec(authorization);
  if (!match) {
    return null;
  }

  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const jwksUrl = process.env.NEON_AUTH_JWKS_URL;
  if (!baseUrl || !jwksUrl) {
    throw new Error(
      "Bearer authentication requires NEON_AUTH_BASE_URL and NEON_AUTH_JWKS_URL.",
    );
  }

  remoteJwks ??= createRemoteJWKSet(new URL(jwksUrl));
  const issuer = new URL(baseUrl).origin;

  try {
    const { payload } = await jwtVerify(match[1], remoteJwks, {
      issuer,
      audience: issuer,
    });
    return typeof payload.sub === "string" ? { id: payload.sub } : null;
  } catch (error) {
    if (error instanceof joseErrors.JOSEError) {
      return null;
    }

    throw error;
  }
}

export async function getOrganizerMemberships(
  userId: string,
): Promise<OrganizerMembershipSummary[]> {
  return getDatabase()
    .select({
      organizerId: organizerMembers.organizerId,
      organizerSlug: organizers.slug,
      organizerName: organizers.displayName,
      organizerContactPhone: organizers.contactPhone,
      organizerStatus: organizers.status,
      organizerReviewNote: organizers.reviewNote,
      role: organizerMembers.role,
    })
    .from(organizerMembers)
    .innerJoin(organizers, eq(organizerMembers.organizerId, organizers.id))
    .where(eq(organizerMembers.userId, userId))
    .orderBy(asc(organizers.displayName));
}

export async function getOrganizerMembership(
  userId: string,
  organizerId: string,
) {
  const [membership] = await getDatabase()
    .select({
      organizerId: organizerMembers.organizerId,
      userId: organizerMembers.userId,
      role: organizerMembers.role,
    })
    .from(organizerMembers)
    .where(
      and(
        eq(organizerMembers.userId, userId),
        eq(organizerMembers.organizerId, organizerId),
      ),
    )
    .limit(1);

  return membership ?? null;
}

export async function getOrganizerMemberList(organizerId: string) {
  return getDatabase()
    .select({
      userId: organizerMembers.userId,
      role: organizerMembers.role,
      createdAt: organizerMembers.createdAt,
    })
    .from(organizerMembers)
    .where(eq(organizerMembers.organizerId, organizerId))
    .orderBy(asc(organizerMembers.createdAt), asc(organizerMembers.userId));
}
