import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gt, inArray, or } from "drizzle-orm";
import { getDatabase, getTransactionalDatabase } from "@/server/db";
import { getEndOfYolaDay } from "@/features/events/date-utils";
import {
  eventTeamInvitations,
  eventTeamMembers,
  events,
  orderItems,
  orders,
  organizers,
  organizerMembers,
  tickets,
} from "@/server/db/schema";
import { hashSecureToken } from "@/server/payments/ticket-tokens";
import {
  getTeamAccessLockReason,
  invitationMatchesAccount,
} from "./team-access";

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
      acceptedUserId: eventTeamInvitations.acceptedUserId,
      eventStatus: events.status,
      eventStartsAt: events.startsAt,
      eventEndsAt: events.endsAt,
    }).from(eventTeamInvitations)
      .innerJoin(events, eq(events.id, eventTeamInvitations.eventId))
      .where(eq(eventTeamInvitations.eventId, eventId))
      .orderBy(asc(eventTeamInvitations.createdAt)),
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
  const latestInvitationStatus = new Map<string, string>();
  for (const invitation of invitations) {
    if (invitation.acceptedUserId) {
      latestInvitationStatus.set(invitation.acceptedUserId, invitation.status);
    }
  }
  const now = new Date();
  return {
    event,
    members: members.map((member) => ({
      ...member,
      checkIns:
        (counts.get(member.userId) ?? 0) +
        (counts.get(`invite:${member.id}`) ?? 0),
      revoked:
        latestInvitationStatus.get(member.userId) === "revoked" ||
        latestInvitationStatus.get(`invite:${member.id}`) === "revoked",
    })),
    invitations: invitations.map((invitation) => ({
      id: invitation.id,
      email: invitation.email,
      expiresAt: invitation.expiresAt,
      status:
        invitation.status === "pending" &&
        (invitation.expiresAt <= now ||
          invitation.eventStatus === "completed" ||
          invitation.eventStatus === "cancelled" ||
          getEndOfYolaDay(invitation.eventEndsAt ?? invitation.eventStartsAt) <= now)
          ? "expired" as const
          : invitation.status as "pending" | "accepted" | "revoked" | "expired",
    })),
  };
}

export async function getTeamMemberDashboardData(eventId: string, memberId: string) {
  const database = getDatabase();
  const [record] = await database
    .select({
      memberId: eventTeamMembers.id,
      memberUserId: eventTeamMembers.userId,
      email: eventTeamMembers.email,
      memberStatus: eventTeamMembers.status,
      eventId: events.id,
      eventTitle: events.title,
      eventStatus: events.status,
      eventStartsAt: events.startsAt,
      eventEndsAt: events.endsAt,
      organizerName: organizers.displayName,
    })
    .from(eventTeamMembers)
    .innerJoin(events, eq(events.id, eventTeamMembers.eventId))
    .innerJoin(organizers, eq(organizers.id, events.organizerId))
    .where(and(
      eq(eventTeamMembers.id, memberId),
      eq(eventTeamMembers.eventId, eventId),
    ))
    .limit(1);
  if (!record) return null;

  const actorIds = [...new Set([record.memberUserId, `invite:${record.memberId}`])];
  const [accessInvitation, checkInCount, checkIns] = await Promise.all([
    database.select({
      status: eventTeamInvitations.status,
      expiresAt: eventTeamInvitations.expiresAt,
    })
      .from(eventTeamInvitations)
      .where(and(
        eq(eventTeamInvitations.eventId, eventId),
        inArray(eventTeamInvitations.status, ["accepted", "revoked"]),
        inArray(eventTeamInvitations.acceptedUserId, actorIds),
      ))
      .orderBy(desc(eventTeamInvitations.createdAt))
      .limit(1),
    database.select({ total: count() })
      .from(tickets)
      .where(and(
        eq(tickets.eventId, eventId),
        eq(tickets.status, "checked_in"),
        inArray(tickets.checkedInByUserId, actorIds),
      )),
    database.select({
      attendeeName: orders.buyerName,
      ticketName: orderItems.ticketName,
      checkedInAt: tickets.checkedInAt,
    })
      .from(tickets)
      .innerJoin(orders, eq(orders.id, tickets.orderId))
      .innerJoin(orderItems, eq(orderItems.id, tickets.orderItemId))
      .where(and(
        eq(tickets.eventId, eventId),
        eq(tickets.status, "checked_in"),
        inArray(tickets.checkedInByUserId, actorIds),
      ))
      .orderBy(desc(tickets.checkedInAt))
      .limit(25),
  ]);
  const latestAccessInvitation = accessInvitation[0];
  const revoked = latestAccessInvitation?.status === "revoked";
  const lockReason = getTeamAccessLockReason({
    eventStatus: record.eventStatus,
    eventStartsAt: record.eventStartsAt,
    eventEndsAt: record.eventEndsAt,
    memberStatus: record.memberStatus,
    revoked,
    accessExpiresAt:
      latestAccessInvitation?.status === "accepted"
        ? latestAccessInvitation.expiresAt
        : null,
  });
  const eventEndOfDay = getEndOfYolaDay(record.eventEndsAt ?? record.eventStartsAt);
  const accessExpiresAt =
    latestAccessInvitation?.status === "accepted"
      ? new Date(Math.min(eventEndOfDay.getTime(), latestAccessInvitation.expiresAt.getTime()))
    : eventEndOfDay;

  return {
    event: {
      id: record.eventId,
      title: record.eventTitle,
      status: record.eventStatus,
      startsAt: record.eventStartsAt,
      endsAt: record.eventEndsAt,
      organizerName: record.organizerName,
    },
    member: {
      id: record.memberId,
      email: record.email,
      status: record.memberStatus,
      revoked,
    },
    checkInCount: checkInCount[0]?.total ?? 0,
    checkIns,
    lockReason,
    accessExpiresAt,
  };
}

export async function getDelegatedTeamData(
  userId: string,
  email: string,
  emailVerified: boolean,
) {
  const database = getDatabase();
  const normalizedEmail = email.trim().toLowerCase();
  const memberIdentityFilter = emailVerified
    ? or(
        eq(eventTeamMembers.userId, userId),
        eq(eventTeamMembers.email, normalizedEmail),
      )
    : eq(eventTeamMembers.userId, userId);
  const memberRows = await database
    .select({
      id: eventTeamMembers.id,
      eventId: events.id,
    })
    .from(eventTeamMembers)
    .innerJoin(events, eq(events.id, eventTeamMembers.eventId))
    .where(and(
      eq(eventTeamMembers.role, "check_in"),
      memberIdentityFilter,
    ))
    .orderBy(desc(events.startsAt));

  const members = (await Promise.all(
    memberRows.map(({ id, eventId }) =>
      getTeamMemberDashboardData(eventId, id),
    ),
  )).filter((member) => member !== null);

  const invitations = emailVerified
    ? await database
        .select({
          id: eventTeamInvitations.id,
          email: eventTeamInvitations.email,
          status: eventTeamInvitations.status,
          expiresAt: eventTeamInvitations.expiresAt,
          eventId: events.id,
          eventTitle: events.title,
          eventStatus: events.status,
          eventStartsAt: events.startsAt,
          eventEndsAt: events.endsAt,
          organizerName: organizers.displayName,
        })
        .from(eventTeamInvitations)
        .innerJoin(events, eq(events.id, eventTeamInvitations.eventId))
        .innerJoin(organizers, eq(organizers.id, events.organizerId))
        .where(and(
          eq(eventTeamInvitations.email, normalizedEmail),
          eq(eventTeamInvitations.status, "pending"),
        ))
        .orderBy(desc(eventTeamInvitations.createdAt))
    : [];
  const now = new Date();

  return {
    members,
    invitations: invitations.map((invitation) => {
      const eventEnded =
        getEndOfYolaDay(invitation.eventEndsAt ?? invitation.eventStartsAt) <= now ||
        invitation.eventStatus === "completed" ||
        invitation.eventStatus === "cancelled";
      const expired = invitation.expiresAt <= now || eventEnded;
      return {
        id: invitation.id,
        email: invitation.email,
        eventId: invitation.eventId,
        eventTitle: invitation.eventTitle,
        organizerName: invitation.organizerName,
        expiresAt: invitation.expiresAt,
        status: expired ? "expired" as const : "pending" as const,
      };
    }),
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
        status: events.status,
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
    if (event.status === "cancelled" || event.status === "completed") {
      throw new Error("This event is no longer accepting team invitations.");
    }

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
        eventStatus: events.status,
        eventStartsAt: events.startsAt,
        eventEndsAt: events.endsAt,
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
    const expiresAt = new Date(Math.min(
      invitation.expiresAt.getTime(),
      getEndOfYolaDay(invitation.eventEndsAt ?? invitation.eventStartsAt).getTime(),
    ));
    if (
      invitation.status !== "pending" ||
      expiresAt <= new Date() ||
      invitation.eventStatus === "cancelled" ||
      invitation.eventStatus === "completed"
    ) {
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
      expiresAt,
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
  if (status === "active") {
    const [member] = await getDatabase()
      .select({ userId: eventTeamMembers.userId })
      .from(eventTeamMembers)
      .where(and(
        eq(eventTeamMembers.id, memberId),
        eq(eventTeamMembers.eventId, eventId),
      ))
      .limit(1);
    if (!member) throw new Error("This team member no longer exists.");
    const [latestInvitation] = await getDatabase()
      .select({ status: eventTeamInvitations.status })
      .from(eventTeamInvitations)
      .where(and(
        eq(eventTeamInvitations.eventId, eventId),
        inArray(eventTeamInvitations.status, ["accepted", "revoked"]),
        inArray(eventTeamInvitations.acceptedUserId, [
          member.userId,
          `invite:${memberId}`,
        ]),
      ))
      .orderBy(desc(eventTeamInvitations.createdAt))
      .limit(1);
    if (latestInvitation?.status === "revoked") {
      throw new Error("A revoked invitation cannot be re-enabled. Send a new invite instead.");
    }
  }
  await getDatabase().update(eventTeamMembers).set({
    status,
    disabledAt: status === "disabled" ? new Date() : null,
    updatedAt: new Date(),
  }).where(and(
    eq(eventTeamMembers.id, memberId),
    eq(eventTeamMembers.eventId, eventId),
  ));
}

export async function revokeTeamMember(userId: string, eventId: string, memberId: string) {
  await requireTeamOwner(userId, eventId);
  return getTransactionalDatabase().transaction(async (transaction) => {
    const [member] = await transaction
      .select({ id: eventTeamMembers.id, userId: eventTeamMembers.userId })
      .from(eventTeamMembers)
      .where(and(
        eq(eventTeamMembers.id, memberId),
        eq(eventTeamMembers.eventId, eventId),
      ))
      .limit(1)
      .for("update");
    if (!member) throw new Error("This team member no longer exists.");

    const now = new Date();
    await transaction.update(eventTeamMembers).set({
      status: "disabled",
      disabledAt: now,
      updatedAt: now,
    }).where(eq(eventTeamMembers.id, member.id));
    await transaction.update(eventTeamInvitations).set({
      status: "revoked",
      revokedAt: now,
      updatedAt: now,
    }).where(and(
      eq(eventTeamInvitations.eventId, eventId),
      eq(eventTeamInvitations.status, "accepted"),
      inArray(eventTeamInvitations.acceptedUserId, [
        member.userId,
        `invite:${member.id}`,
      ]),
    ));
  });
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

export async function acceptTeamInvitation(
  token: string,
  account?: { id: string; email: string; emailVerified: boolean },
) {
  return getTransactionalDatabase().transaction(async (transaction) => {
    const [invitation] = await transaction.select({
      id: eventTeamInvitations.id,
      eventId: eventTeamInvitations.eventId,
      email: eventTeamInvitations.email,
      invitedByUserId: eventTeamInvitations.invitedByUserId,
      status: eventTeamInvitations.status,
      expiresAt: eventTeamInvitations.expiresAt,
      acceptedUserId: eventTeamInvitations.acceptedUserId,
      eventStatus: events.status,
      eventStartsAt: events.startsAt,
      eventEndsAt: events.endsAt,
    }).from(eventTeamInvitations)
      .innerJoin(events, eq(events.id, eventTeamInvitations.eventId))
      .where(eq(eventTeamInvitations.tokenHash, hashSecureToken(token)))
      .limit(1)
      .for("update");
    if (!invitation) return null;
    const expiresAt = new Date(Math.min(
      invitation.expiresAt.getTime(),
      getEndOfYolaDay(invitation.eventEndsAt ?? invitation.eventStartsAt).getTime(),
    ));
    if (
      !["pending", "accepted"].includes(invitation.status) ||
      expiresAt <= new Date() ||
      invitation.eventStatus === "cancelled" ||
      invitation.eventStatus === "completed"
    ) {
      return null;
    }
    const canLinkAccount = account && invitationMatchesAccount({
      accountEmail: account.email,
      emailVerified: account.emailVerified,
      invitationEmail: invitation.email,
    });

    if (invitation.status === "accepted") {
      if (!invitation.acceptedUserId) return null;
      const memberQuery = transaction.select({
        id: eventTeamMembers.id,
        userId: eventTeamMembers.userId,
        status: eventTeamMembers.status,
      }).from(eventTeamMembers).where(and(
        eq(eventTeamMembers.eventId, invitation.eventId),
        invitation.acceptedUserId.startsWith("invite:")
          ? eq(eventTeamMembers.id, invitation.acceptedUserId.slice("invite:".length))
          : eq(eventTeamMembers.userId, invitation.acceptedUserId),
      )).limit(1);
      const [member] = await memberQuery;
      if (!member || member.status !== "active") return null;

      return { eventId: invitation.eventId, memberId: member.id, expiresAt };
    }

    const acceptedAt = new Date();
    const memberUserId = canLinkAccount ? account.id : `invite:${randomUUID()}`;
    let [member] = canLinkAccount
      ? await transaction.select({
          id: eventTeamMembers.id,
        }).from(eventTeamMembers).where(and(
          eq(eventTeamMembers.eventId, invitation.eventId),
          eq(eventTeamMembers.userId, account.id),
        )).limit(1)
      : [];
    if (member) {
      await transaction.update(eventTeamMembers).set({
        email: invitation.email,
        invitedByUserId: invitation.invitedByUserId,
        role: "check_in",
        status: "active",
        acceptedAt,
        disabledAt: null,
        updatedAt: acceptedAt,
      }).where(eq(eventTeamMembers.id, member.id));
    } else {
      const memberId = randomUUID();
      const userId = canLinkAccount ? memberUserId : `invite:${memberId}`;
      await transaction.insert(eventTeamMembers).values({
        id: memberId,
        eventId: invitation.eventId,
        userId,
        email: invitation.email,
        invitedByUserId: invitation.invitedByUserId,
        role: "check_in",
        status: "active",
        acceptedAt,
      });
      member = { id: memberId };
    }
    await transaction.update(eventTeamInvitations).set({
      status: "accepted",
      acceptedUserId: canLinkAccount
        ? memberUserId
        : `invite:${member.id}`,
      acceptedAt,
      updatedAt: acceptedAt,
    }).where(eq(eventTeamInvitations.id, invitation.id));
    return { eventId: invitation.eventId, memberId: member.id, expiresAt };
  });
}
