import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, eq, gt, inArray } from "drizzle-orm";
import { getDatabase, getTransactionalDatabase } from "@/server/db";
import { getEndOfYolaDay } from "@/features/events/date-utils";
import {
  eventTeamInvitations,
  eventTeamMembers,
  events,
  organizerMembers,
  tickets,
} from "@/server/db/schema";
import { hashSecureToken } from "@/server/payments/ticket-tokens";

export const TEAM_INVITE_LIMIT = 3;

export async function getOrganizerTeamEvents(userId: string) {
  return getDatabase()
    .select({ id: events.id, title: events.title })
    .from(events)
    .innerJoin(organizerMembers, eq(organizerMembers.organizerId, events.organizerId))
    .where(and(
      eq(organizerMembers.userId, userId),
      inArray(organizerMembers.role, ["owner", "admin"]),
      inArray(events.status, ["published", "paused", "completed"]),
      eq(events.isDemo, false),
    ))
    .orderBy(asc(events.startsAt), asc(events.title));
}

export async function getOrganizerTeamData(userId: string, eventId: string) {
  const database = getDatabase();
  const [event] = await database
    .select({ id: events.id, title: events.title })
    .from(events)
    .innerJoin(organizerMembers, eq(organizerMembers.organizerId, events.organizerId))
    .where(and(
      eq(events.id, eventId),
      eq(organizerMembers.userId, userId),
      inArray(organizerMembers.role, ["owner", "admin"]),
    ))
    .limit(1);
  if (!event) return null;

  const [members, invitations, checkIns] = await Promise.all([
    database.select({
      id: eventTeamMembers.id,
      userId: eventTeamMembers.userId,
      email: eventTeamMembers.email,
      status: eventTeamMembers.status,
      acceptedAt: eventTeamMembers.acceptedAt,
    }).from(eventTeamMembers).where(eq(eventTeamMembers.eventId, eventId)).orderBy(asc(eventTeamMembers.acceptedAt)),
    database.select({
      id: eventTeamInvitations.id,
      email: eventTeamInvitations.email,
      status: eventTeamInvitations.status,
      expiresAt: eventTeamInvitations.expiresAt,
    }).from(eventTeamInvitations).where(eq(eventTeamInvitations.eventId, eventId)).orderBy(asc(eventTeamInvitations.createdAt)),
    database.select({
      userId: tickets.checkedInByUserId,
      total: count(),
    }).from(tickets).where(and(
      eq(tickets.eventId, eventId),
      eq(tickets.status, "checked_in"),
    )).groupBy(tickets.checkedInByUserId),
  ]);
  const counts = new Map(
    checkIns.filter((row) => row.userId).map((row) => [row.userId as string, row.total]),
  );
  const now = new Date();
  return {
    event,
    members: members.map((member) => ({
      ...member,
      checkIns: counts.get(member.userId) ?? 0,
    })),
    invitations: invitations.map((invitation) => ({
      ...invitation,
      status:
        invitation.status === "pending" && invitation.expiresAt <= now
          ? "expired" as const
          : invitation.status,
    })),
  };
}

export async function inviteOrganizerTeamMember(userId: string, eventId: string, email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Enter a valid email address.");
  }
  return getTransactionalDatabase().transaction(async (transaction) => {
    const [event] = await transaction
      .select({
        id: events.id,
        title: events.title,
        startsAt: events.startsAt,
        endsAt: events.endsAt,
      })
      .from(events)
      .innerJoin(organizerMembers, eq(organizerMembers.organizerId, events.organizerId))
      .where(and(
        eq(events.id, eventId),
        eq(organizerMembers.userId, userId),
        inArray(organizerMembers.role, ["owner", "admin"]),
      ))
      .limit(1);
    if (!event) throw new Error("You cannot invite team members to this event.");

    const [existing] = await transaction.select({ id: eventTeamMembers.id })
      .from(eventTeamMembers).where(and(
        eq(eventTeamMembers.eventId, eventId),
        eq(eventTeamMembers.email, normalizedEmail),
        eq(eventTeamMembers.status, "active"),
      )).limit(1);
    if (existing) throw new Error("This person already has access to the event.");

    const [pending] = await transaction.select({ id: eventTeamInvitations.id })
      .from(eventTeamInvitations).where(and(
        eq(eventTeamInvitations.eventId, eventId),
        eq(eventTeamInvitations.email, normalizedEmail),
        eq(eventTeamInvitations.status, "pending"),
        gt(eventTeamInvitations.expiresAt, new Date()),
      )).limit(1);
    if (pending) throw new Error("An invitation is already pending for this email.");

    const [activeCount] = await transaction.select({ total: count() })
      .from(eventTeamMembers).where(and(
        eq(eventTeamMembers.eventId, eventId),
        eq(eventTeamMembers.status, "active"),
      ));
    const [pendingCount] = await transaction.select({ total: count() })
      .from(eventTeamInvitations).where(and(
        eq(eventTeamInvitations.eventId, eventId),
        eq(eventTeamInvitations.status, "pending"),
        gt(eventTeamInvitations.expiresAt, new Date()),
      ));
    if ((activeCount?.total ?? 0) + (pendingCount?.total ?? 0) >= TEAM_INVITE_LIMIT) {
      throw new Error("This event already has three active or pending team invites.");
    }

    const token = randomUUID() + randomUUID();
    const expiresAt = getEndOfYolaDay(event.endsAt ?? event.startsAt);
    if (expiresAt <= new Date()) {
      throw new Error("This event has already ended, so new team invitations are closed.");
    }
    await transaction.insert(eventTeamInvitations).values({
      eventId,
      email: normalizedEmail,
      tokenHash: hashSecureToken(token),
      invitedByUserId: userId,
      role: "check_in",
      status: "pending",
      expiresAt,
    });
    return { token, email: normalizedEmail, eventTitle: event.title, expiresAt };
  });
}

export async function resendTeamInvitation(userId: string, eventId: string, invitationId: string) {
  return getTransactionalDatabase().transaction(async (transaction) => {
    const [invitation] = await transaction
      .select({
        id: eventTeamInvitations.id,
        email: eventTeamInvitations.email,
        status: eventTeamInvitations.status,
        expiresAt: eventTeamInvitations.expiresAt,
        eventTitle: events.title,
      })
      .from(eventTeamInvitations)
      .innerJoin(events, eq(events.id, eventTeamInvitations.eventId))
      .innerJoin(organizerMembers, eq(organizerMembers.organizerId, events.organizerId))
      .where(and(
        eq(eventTeamInvitations.id, invitationId),
        eq(eventTeamInvitations.eventId, eventId),
        eq(organizerMembers.userId, userId),
        inArray(organizerMembers.role, ["owner", "admin"]),
      ))
      .limit(1)
      .for("update");

    if (!invitation) throw new Error("You cannot manage this event team.");
    if (invitation.status !== "pending" || invitation.expiresAt <= new Date()) {
      throw new Error("This invitation is no longer pending or has expired.");
    }

    const token = randomUUID() + randomUUID();
    await transaction.update(eventTeamInvitations).set({
      tokenHash: hashSecureToken(token),
      updatedAt: new Date(),
    }).where(eq(eventTeamInvitations.id, invitation.id));

    return {
      token,
      email: invitation.email,
      eventTitle: invitation.eventTitle,
      expiresAt: invitation.expiresAt,
    };
  });
}

async function requireTeamOwner(userId: string, eventId: string) {
  const [event] = await getDatabase()
    .select({ id: events.id })
    .from(events)
    .innerJoin(organizerMembers, eq(organizerMembers.organizerId, events.organizerId))
    .where(and(
      eq(events.id, eventId),
      eq(organizerMembers.userId, userId),
      inArray(organizerMembers.role, ["owner", "admin"]),
    ))
    .limit(1);
  if (!event) throw new Error("You cannot manage this event team.");
}

export async function setTeamMemberStatus(userId: string, eventId: string, memberId: string, status: "active" | "disabled") {
  await requireTeamOwner(userId, eventId);
  await getDatabase().update(eventTeamMembers).set({
    status,
    disabledAt: status === "disabled" ? new Date() : null,
    updatedAt: new Date(),
  }).where(and(
    eq(eventTeamMembers.id, memberId),
    eq(eventTeamMembers.eventId, eventId),
  ));
}

export async function revokeTeamInvitation(userId: string, eventId: string, invitationId: string) {
  await requireTeamOwner(userId, eventId);
  await getDatabase().update(eventTeamInvitations).set({
    status: "revoked",
    revokedAt: new Date(),
    updatedAt: new Date(),
  }).where(and(
    eq(eventTeamInvitations.id, invitationId),
    eq(eventTeamInvitations.eventId, eventId),
    eq(eventTeamInvitations.status, "pending"),
  ));
}

export async function acceptTeamInvitation(token: string) {
  return getTransactionalDatabase().transaction(async (transaction) => {
    const [invitation] = await transaction.select({
      id: eventTeamInvitations.id,
      eventId: eventTeamInvitations.eventId,
      email: eventTeamInvitations.email,
      invitedByUserId: eventTeamInvitations.invitedByUserId,
      status: eventTeamInvitations.status,
      expiresAt: eventTeamInvitations.expiresAt,
      acceptedUserId: eventTeamInvitations.acceptedUserId,
    }).from(eventTeamInvitations)
      .where(eq(eventTeamInvitations.tokenHash, hashSecureToken(token)))
      .limit(1)
      .for("update");
    if (
      !invitation ||
      !["pending", "accepted"].includes(invitation.status) ||
      invitation.expiresAt <= new Date()
    ) {
      return null;
    }
    if (invitation.status === "accepted" && invitation.acceptedUserId?.startsWith("invite:")) {
      const memberId = invitation.acceptedUserId.slice("invite:".length);
      const [member] = await transaction.select({ id: eventTeamMembers.id })
        .from(eventTeamMembers)
        .where(and(
          eq(eventTeamMembers.id, memberId),
          eq(eventTeamMembers.eventId, invitation.eventId),
          eq(eventTeamMembers.status, "active"),
        ))
        .limit(1);
      if (!member) return null;
      return {
        eventId: invitation.eventId,
        memberId: member.id,
        expiresAt: invitation.expiresAt,
      };
    }
    const acceptedAt = new Date();
    const memberId = randomUUID();
    await transaction.insert(eventTeamMembers).values({
      id: memberId,
      eventId: invitation.eventId,
      userId: `invite:${memberId}`,
      email: invitation.email,
      invitedByUserId: invitation.invitedByUserId,
      role: "check_in",
      status: "active",
      acceptedAt,
    });
    await transaction.update(eventTeamInvitations).set({
      status: "accepted",
      acceptedUserId: `invite:${memberId}`,
      acceptedAt,
      updatedAt: acceptedAt,
    }).where(eq(eventTeamInvitations.id, invitation.id));
    return { eventId: invitation.eventId, memberId, expiresAt: invitation.expiresAt };
  });
}
