import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
} from "drizzle-orm";
import { getEndOfYolaDay } from "@/features/events/date-utils";
import { getTransactionalDatabase, getDatabase } from "@/server/db";
import {
  events,
  organizerAuditLogs,
  organizerMembers,
  eventTeamMembers,
  orderItems,
  orders,
  tickets,
} from "@/server/db/schema";
import { hashSecureToken } from "@/server/payments/ticket-tokens";

const ticketManagerRoles = ["owner", "admin", "staff"] as const;
const availableTicketStatuses = ["valid", "checked_in", "void"] as const;
const ticketPageSize = 25;

export type TicketListFilter =
  | "all"
  | (typeof availableTicketStatuses)[number];

export type OrganizerTicketEvent = {
  id: string;
  title: string;
  startsAt: Date;
  venueName: string;
  venueArea: string;
  soldCount: number;
  checkedInCount: number;
  voidCount: number;
};

export async function getOrganizerTicketEvents(userId: string) {
  const database = getDatabase();
  const eventRows = await database
    .select({
      id: events.id,
      title: events.title,
      startsAt: events.startsAt,
      venueName: events.venueName,
      venueArea: events.venueArea,
    })
    .from(events)
    .innerJoin(
      organizerMembers,
      eq(organizerMembers.organizerId, events.organizerId),
    )
    .where(
      and(
        eq(organizerMembers.userId, userId),
        inArray(organizerMembers.role, [...ticketManagerRoles]),
        inArray(events.status, ["published", "paused", "completed"]),
        eq(events.isDemo, false),
      ),
    )
    .orderBy(desc(events.startsAt), asc(events.title));

  if (eventRows.length === 0) {
    return [];
  }

  const ticketCounts = await database
    .select({
      eventId: tickets.eventId,
      status: tickets.status,
      total: count(),
    })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .where(
      and(
        inArray(
          tickets.eventId,
          eventRows.map(({ id }) => id),
        ),
        eq(orders.status, "paid"),
      ),
    )
    .groupBy(tickets.eventId, tickets.status);
  const countsByEvent = new Map<
    string,
    { soldCount: number; checkedInCount: number; voidCount: number }
  >();

  for (const ticketCount of ticketCounts) {
    const counts = countsByEvent.get(ticketCount.eventId) ?? {
      soldCount: 0,
      checkedInCount: 0,
      voidCount: 0,
    };

    if (ticketCount.status === "valid") {
      counts.soldCount += ticketCount.total;
    } else if (ticketCount.status === "checked_in") {
      counts.soldCount += ticketCount.total;
      counts.checkedInCount += ticketCount.total;
    } else if (ticketCount.status === "void") {
      counts.voidCount += ticketCount.total;
    }

    countsByEvent.set(ticketCount.eventId, counts);
  }

  return eventRows.map<OrganizerTicketEvent>((event) => ({
    ...event,
    ...(countsByEvent.get(event.id) ?? {
      soldCount: 0,
      checkedInCount: 0,
      voidCount: 0,
    }),
  }));
}

export async function getOrganizerTicketPageData({
  userId,
  eventId,
  filter,
  page,
  search,
}: {
  userId: string;
  eventId: string;
  filter: TicketListFilter;
  page: number;
  search: string;
}) {
  const database = getDatabase();
  const event = await getOrganizerTicketEvent(userId, eventId);
  if (!event) {
    return null;
  }

  const where = buildTicketFilterWhere({ eventId, filter, search });
  const [countRow] = await database
    .select({ total: count() })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .innerJoin(orderItems, eq(orderItems.id, tickets.orderItemId))
    .where(where);
  const total = countRow?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / ticketPageSize));
  const currentPage = Math.min(Math.max(1, page), pageCount);
  const ticketRows = await database
    .select({
      id: tickets.id,
      buyerName: orders.buyerName,
      buyerEmail: orders.buyerEmail,
      buyerPhone: orders.buyerPhone,
      ticketName: orderItems.ticketName,
      status: tickets.status,
      checkedInAt: tickets.checkedInAt,
      createdAt: tickets.createdAt,
    })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .innerJoin(orderItems, eq(orderItems.id, tickets.orderItemId))
    .where(where)
    .orderBy(desc(tickets.createdAt), desc(tickets.id))
    .limit(ticketPageSize)
    .offset((currentPage - 1) * ticketPageSize);

  return {
    event,
    tickets: ticketRows,
    total,
    page: currentPage,
    pageCount,
  };
}

export async function getOrganizerTicketExportData({
  userId,
  eventId,
  filter,
  search,
}: {
  userId: string;
  eventId: string;
  filter: TicketListFilter;
  search: string;
}) {
  const event = await getOrganizerTicketEvent(userId, eventId);
  if (!event) {
    return null;
  }

  const ticketRows = await getDatabase()
    .select({
      buyerName: orders.buyerName,
      buyerEmail: orders.buyerEmail,
      buyerPhone: orders.buyerPhone,
      ticketName: orderItems.ticketName,
      status: tickets.status,
      checkedInAt: tickets.checkedInAt,
      createdAt: tickets.createdAt,
    })
    .from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .innerJoin(orderItems, eq(orderItems.id, tickets.orderItemId))
    .where(buildTicketFilterWhere({ eventId, filter, search }))
    .orderBy(desc(tickets.createdAt), desc(tickets.id));

  return { event, tickets: ticketRows };
}

async function getOrganizerTicketEvent(userId: string, eventId: string) {
  const [event] = await getDatabase()
    .select({
      id: events.id,
      title: events.title,
      startsAt: events.startsAt,
      venueName: events.venueName,
      venueArea: events.venueArea,
    })
    .from(events)
    .innerJoin(
      organizerMembers,
      eq(organizerMembers.organizerId, events.organizerId),
    )
    .where(
      and(
        eq(events.id, eventId),
        eq(organizerMembers.userId, userId),
        inArray(organizerMembers.role, [...ticketManagerRoles]),
        inArray(events.status, ["published", "paused", "completed"]),
        eq(events.isDemo, false),
      ),
    )
    .limit(1);

  return event ?? null;
}

function buildTicketFilterWhere({
  eventId,
  filter,
  search,
}: {
  eventId: string;
  filter: TicketListFilter;
  search: string;
}) {
  const filters = [
    eq(tickets.eventId, eventId),
    eq(orders.status, "paid"),
    inArray(tickets.status, [...availableTicketStatuses]),
  ];

  if (filter !== "all") {
    filters.push(eq(tickets.status, filter));
  }

  if (search) {
    const searchPattern = `%${search}%`;
    const searchFilter = or(
      ilike(orders.buyerName, searchPattern),
      ilike(orders.buyerEmail, searchPattern),
      ilike(orders.buyerPhone, searchPattern),
      ilike(orderItems.ticketName, searchPattern),
    );
    if (searchFilter) {
      filters.push(searchFilter);
    }
  }

  return and(...filters);
}

export type TicketCheckInResult =
  | {
      status: "checked_in" | "already_checked_in";
      ticketName: string;
      attendeeName: string;
      checkedInAt: Date | null;
    }
  | { status: "event_unavailable" | "invalid_ticket" | "wrong_event" };

export async function checkInOrganizerTicket({
  userId,
  teamMemberId,
  eventId,
  qrToken,
}: {
  userId?: string;
  teamMemberId?: string;
  eventId: string;
  qrToken: string;
}): Promise<TicketCheckInResult> {
  const tokenHash = hashSecureToken(qrToken);

  return getTransactionalDatabase().transaction(async (transaction) => {
    let event:
      | { organizerId: string; startsAt: Date; endsAt: Date | null }
      | undefined;
    let actorUserId: string | undefined;
    if (userId) {
      [event] = await transaction
        .select({
          organizerId: events.organizerId,
          startsAt: events.startsAt,
          endsAt: events.endsAt,
        })
        .from(events)
        .innerJoin(
          organizerMembers,
          eq(organizerMembers.organizerId, events.organizerId),
        )
        .where(
          and(
            eq(events.id, eventId),
            eq(organizerMembers.userId, userId),
            inArray(organizerMembers.role, [...ticketManagerRoles]),
            inArray(events.status, ["published", "paused", "completed"]),
            eq(events.isDemo, false),
          ),
        )
        .limit(1);
      if (event) actorUserId = userId;
    }

    if (!event && (teamMemberId || userId)) {
      const membershipFilter = teamMemberId
        ? eq(eventTeamMembers.id, teamMemberId)
        : userId
          ? eq(eventTeamMembers.userId, userId)
          : undefined;
      if (membershipFilter) {
        const [teamMembership] = await transaction
          .select({
            organizerId: events.organizerId,
            startsAt: events.startsAt,
            endsAt: events.endsAt,
            userId: eventTeamMembers.userId,
          })
          .from(events)
          .innerJoin(eventTeamMembers, eq(eventTeamMembers.eventId, events.id))
          .where(and(
            eq(events.id, eventId),
            membershipFilter,
            eq(eventTeamMembers.status, "active"),
            eq(eventTeamMembers.role, "check_in"),
            inArray(events.status, ["published", "paused", "completed"]),
          ))
          .limit(1)
          .for("update");
        if (
          teamMembership &&
          getEndOfYolaDay(teamMembership.endsAt ?? teamMembership.startsAt) > new Date()
        ) {
          event = teamMembership;
          actorUserId = teamMembership.userId;
        }
      }
    }

    if (!event || !actorUserId) {
      return { status: "event_unavailable" };
    }

    const [ticket] = await transaction
      .select({
        id: tickets.id,
        eventId: tickets.eventId,
        orderId: tickets.orderId,
        orderItemId: tickets.orderItemId,
        status: tickets.status,
        checkedInAt: tickets.checkedInAt,
      })
      .from(tickets)
      .where(eq(tickets.tokenHash, tokenHash))
      .for("update")
      .limit(1);

    if (!ticket) {
      return { status: "invalid_ticket" };
    }

    if (ticket.eventId !== eventId) {
      return { status: "wrong_event" };
    }

    const [order] = await transaction
      .select({
        status: orders.status,
        buyerName: orders.buyerName,
        ticketName: orderItems.ticketName,
      })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.id, ticket.orderItemId))
      .where(eq(orders.id, ticket.orderId))
      .limit(1);

    if (!order || order.status !== "paid") {
      return { status: "invalid_ticket" };
    }

    if (ticket.status === "checked_in") {
      return {
        status: "already_checked_in",
        ticketName: order.ticketName,
        attendeeName: order.buyerName,
        checkedInAt: ticket.checkedInAt,
      };
    }

    if (ticket.status !== "valid") {
      return { status: "invalid_ticket" };
    }

    const checkedInAt = new Date();
    const [checkedInTicket] = await transaction
      .update(tickets)
      .set({ status: "checked_in", checkedInAt, checkedInByUserId: actorUserId })
      .where(and(eq(tickets.id, ticket.id), eq(tickets.status, "valid")))
      .returning({ id: tickets.id });

    if (!checkedInTicket) {
      return { status: "invalid_ticket" };
    }

    await transaction.insert(organizerAuditLogs).values({
      organizerId: event.organizerId,
      userId: actorUserId,
      action: "ticket.check_in",
      note: JSON.stringify({ eventId, ticketId: ticket.id }),
    });

    return {
      status: "checked_in",
      ticketName: order.ticketName,
      attendeeName: order.buyerName,
      checkedInAt,
    };
  });
}
