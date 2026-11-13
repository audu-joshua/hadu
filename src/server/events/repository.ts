import {
  and,
  asc,
  count,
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
  PaginatedEvents,
} from "@/features/events/types";
import { getDatabase } from "@/server/db";
import { events, organizers, ticketTypes } from "@/server/db/schema";

type EventRow = {
  event: typeof events.$inferSelect;
  organizerName: string;
};

export type EventRepository = {
  findPublishedEvents(filters: EventFilters): Promise<PaginatedEvents>;
  findPublishedEventBySlug(slug: string): Promise<EventRecord | null>;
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
      .select({ event: events, organizerName: organizers.displayName })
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

  async findPublishedEventBySlug(slug) {
    const [row] = await getDatabase()
      .select({ event: events, organizerName: organizers.displayName })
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
        name: ticketTypes.name,
        price: ticketTypes.priceNgn,
      })
      .from(ticketTypes)
      .where(eq(ticketTypes.eventId, row.event.id))
      .orderBy(asc(ticketTypes.priceNgn), asc(ticketTypes.name));

    return toEventRecord(row, ticketRows);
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
    return new Map<string, { name: string; price: number }[]>();
  }

  const rows = await getDatabase()
    .select({
      eventId: ticketTypes.eventId,
      name: ticketTypes.name,
      price: ticketTypes.priceNgn,
    })
    .from(ticketTypes)
    .where(inArray(ticketTypes.eventId, eventIds))
    .orderBy(asc(ticketTypes.priceNgn), asc(ticketTypes.name));
  const ticketsByEvent = new Map<string, { name: string; price: number }[]>();

  for (const ticket of rows) {
    const eventTickets = ticketsByEvent.get(ticket.eventId) ?? [];
    eventTickets.push({ name: ticket.name, price: ticket.price });
    ticketsByEvent.set(ticket.eventId, eventTickets);
  }

  return ticketsByEvent;
}

function toEventRecord(
  row: EventRow,
  ticketTypesForEvent: { name: string; price: number }[],
): EventRecord {
  return {
    id: row.event.id,
    slug: row.event.slug,
    title: row.event.title,
    summary: row.event.summary,
    description: row.event.description,
    category: row.event.category,
    startsAt: row.event.startsAt.toISOString(),
    endsAt: row.event.endsAt.toISOString(),
    venue: {
      name: row.event.venueName,
      area: row.event.venueArea,
    },
    organizerName: row.organizerName,
    ticketTypes: ticketTypesForEvent,
    posterTheme: row.event.posterTheme,
    posterEyebrow: row.event.posterEyebrow,
    posterTitle: row.event.posterTitle,
    status: "published",
    isDemo: row.event.isDemo,
  };
}
