import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lt,
  or,
  sql,
} from "drizzle-orm";
import type {
  EventFilters,
  EventRecord,
  EventTicketType,
  PaginatedEvents,
} from "@/features/events/types";
import { getDatabase } from "@/server/db";
import {
  getPaystackMode,
  isPaystackSubaccountReady,
} from "@/server/payments/paystack-mode";
import { events, organizers, ticketTypes } from "@/server/db/schema";
import { getEventPosterUrl } from "@/server/storage/event-posters";

type EventRow = {
  event: typeof events.$inferSelect;
  organizerName: string;
  paystackSubaccountCode: string | null;
  paystackSubaccountMode: string;
};

export type EventRepository = {
  findPublishedEvents(filters: EventFilters): Promise<PaginatedEvents>;
  findRecentlyPublishedEvents(limit: number): Promise<EventRecord[]>;
  findPublishedEventBySlug(slug: string): Promise<EventRecord | null>;
  findPublishedEventSitemapEntries(): Promise<
    Array<{ slug: string; lastModified: Date }>
  >;
};

export const databaseEventRepository: EventRepository = {
  async findPublishedEvents(filters) {
    const database = getDatabase();
    const where = buildEventFilters(filters);
    const [{ total }] = await database
      .select({ total: count() })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(where);
    const rows = await database
      .select({
        event: events,
        organizerName: organizers.displayName,
        paystackSubaccountCode: organizers.paystackSubaccountCode,
        paystackSubaccountMode: organizers.paystackSubaccountMode,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(where)
      .orderBy(asc(events.startsAt), asc(events.id))
      .limit(filters.pageSize)
      .offset((filters.page - 1) * filters.pageSize);
    const ticketsByEvent = await findTicketTypesByEventIds(
      rows.map(({ event }) => event.id),
    );

    return {
      data: rows.map((row) =>
        toEventRecord(row, ticketsByEvent.get(row.event.id) ?? []),
      ),
      pagination: {
        page: filters.page,
        pageSize: filters.pageSize,
        total,
        pages: Math.ceil(total / filters.pageSize),
      },
    };
  },

  async findRecentlyPublishedEvents(limit) {
    const rows = await getDatabase()
      .select({
        event: events,
        organizerName: organizers.displayName,
        paystackSubaccountCode: organizers.paystackSubaccountCode,
        paystackSubaccountMode: organizers.paystackSubaccountMode,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(buildEventFilters({ page: 1, pageSize: limit }))
      .orderBy(desc(events.updatedAt), desc(events.id))
      .limit(limit);
    const ticketsByEvent = await findTicketTypesByEventIds(
      rows.map(({ event }) => event.id),
    );

    return rows.map((row) =>
      toEventRecord(row, ticketsByEvent.get(row.event.id) ?? []),
    );
  },

  async findPublishedEventBySlug(slug) {
    const [row] = await getDatabase()
      .select({
        event: events,
        organizerName: organizers.displayName,
        paystackSubaccountCode: organizers.paystackSubaccountCode,
        paystackSubaccountMode: organizers.paystackSubaccountMode,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(
        and(
          eq(events.slug, slug),
          eq(events.status, "published"),
          eq(organizers.status, "verified"),
          gte(events.startsAt, new Date()),
        ),
      )
      .limit(1);

    if (!row) {
      return null;
    }

    const ticketRows = await getDatabase()
      .select({
        id: ticketTypes.id,
        name: ticketTypes.name,
        price: ticketTypes.priceNgn,
        quantity: ticketTypes.quantity,
        soldQuantity: ticketTypes.soldQuantity,
        reservedQuantity: ticketTypes.reservedQuantity,
        salesStartAt: ticketTypes.salesStartAt,
        salesEndAt: ticketTypes.salesEndAt,
        minPerOrder: ticketTypes.minPerOrder,
        maxPerOrder: ticketTypes.maxPerOrder,
      })
      .from(ticketTypes)
      .where(eq(ticketTypes.eventId, row.event.id))
      .orderBy(asc(ticketTypes.priceNgn), asc(ticketTypes.name));

    return toEventRecord(row, ticketRows.map(toEventTicketType));
  },

  async findPublishedEventSitemapEntries() {
    return getDatabase()
      .select({
        slug: events.slug,
        lastModified: events.updatedAt,
      })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(
        and(
          eq(events.status, "published"),
          eq(organizers.status, "verified"),
          gte(events.startsAt, new Date()),
        ),
      )
      .orderBy(desc(events.updatedAt), asc(events.slug));
  },
};

function buildEventFilters(filters: EventFilters) {
  const conditions = [
    eq(events.status, "published"),
    eq(organizers.status, "verified"),
    gte(events.startsAt, new Date()),
  ];

  if (filters.category) {
    conditions.push(eq(events.category, filters.category));
  }

  if (filters.date) {
    const startAt = new Date(`${filters.date}T00:00:00+01:00`);
    const dayAfter = new Date(startAt);
    dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);
    conditions.push(gte(events.startsAt, startAt), lt(events.startsAt, dayAfter));
  }

  const search = filters.search?.trim();
  if (search) {
    const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    const searchCondition = or(
      ilike(events.title, pattern),
      ilike(events.summary, pattern),
      ilike(sql`${events.category}::text`, pattern),
      ilike(events.venueName, pattern),
      ilike(events.venueArea, pattern),
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  return and(...conditions);
}

async function findTicketTypesByEventIds(eventIds: string[]) {
  if (eventIds.length === 0) {
    return new Map<string, EventTicketType[]>();
  }

  const rows = await getDatabase()
    .select({
      id: ticketTypes.id,
      eventId: ticketTypes.eventId,
      name: ticketTypes.name,
      price: ticketTypes.priceNgn,
      quantity: ticketTypes.quantity,
      soldQuantity: ticketTypes.soldQuantity,
      reservedQuantity: ticketTypes.reservedQuantity,
      salesStartAt: ticketTypes.salesStartAt,
      salesEndAt: ticketTypes.salesEndAt,
      minPerOrder: ticketTypes.minPerOrder,
      maxPerOrder: ticketTypes.maxPerOrder,
    })
    .from(ticketTypes)
    .where(inArray(ticketTypes.eventId, eventIds))
    .orderBy(asc(ticketTypes.priceNgn), asc(ticketTypes.name));
  const ticketsByEvent = new Map<string, EventTicketType[]>();

  for (const ticket of rows) {
    const eventTickets = ticketsByEvent.get(ticket.eventId) ?? [];
    eventTickets.push(toEventTicketType(ticket));
    ticketsByEvent.set(ticket.eventId, eventTickets);
  }

  return ticketsByEvent;
}

function toEventRecord(
  row: EventRow,
  ticketTypesForEvent: EventTicketType[],
): EventRecord {
  return {
    id: row.event.id,
    slug: row.event.slug,
    title: row.event.title,
    summary: row.event.summary,
    description: row.event.description,
    category: row.event.category,
    startsAt: row.event.startsAt.toISOString(),
    endsAt: row.event.endsAt?.toISOString() ?? null,
    contactEmail: row.event.contactEmail,
    contactPhone: row.event.contactPhone,
    venue: {
      name: row.event.venueName,
      area: row.event.venueArea,
    },
    organizerName: row.organizerName,
    ticketTypes: ticketTypesForEvent,
    posterTheme: row.event.posterTheme,
    posterEyebrow: row.event.posterEyebrow,
    posterTitle: row.event.posterTitle,
    posterImageUrl: row.event.posterImageKey
      ? getEventPosterUrl(row.event.posterImageKey)
      : null,
    payoutReady: isPaystackSubaccountReady(
      row.paystackSubaccountCode,
      row.paystackSubaccountMode,
      getPaystackMode(process.env.VERCEL_ENV),
    ),
    status: "published",
    isDemo: row.event.isDemo,
  };
}

function toEventTicketType(ticket: {
  id: string;
  name: string;
  price: number;
  quantity: number;
  soldQuantity: number;
  reservedQuantity: number;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
  minPerOrder: number;
  maxPerOrder: number;
}): EventTicketType {
  return {
    id: ticket.id,
    name: ticket.name,
    price: ticket.price,
    quantity: ticket.quantity,
    availableQuantity:
      ticket.quantity - ticket.soldQuantity - ticket.reservedQuantity,
    salesStartAt: ticket.salesStartAt?.toISOString() ?? null,
    salesEndAt: ticket.salesEndAt?.toISOString() ?? null,
    minPerOrder: ticket.minPerOrder,
    maxPerOrder: ticket.maxPerOrder,
  };
}
