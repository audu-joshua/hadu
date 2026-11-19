import "server-only";
import { and, asc, desc, eq, gte, inArray, isNotNull, sql } from "drizzle-orm";
import { getDatabase } from "@/server/db";
import { events, organizerMembers, orders, payments } from "@/server/db/schema";

export type EarningsPeriod = "all" | "30d" | "90d";

export function parseEarningsPeriod(value: string | undefined): EarningsPeriod {
  return value === "30d" || value === "90d" ? value : "all";
}

export async function getOrganizerEarnings(
  userId: string,
  eventId: string | undefined,
  period: EarningsPeriod,
) {
  const database = getDatabase();
  const memberships = await database
    .select({ organizerId: organizerMembers.organizerId })
    .from(organizerMembers)
    .where(and(
      eq(organizerMembers.userId, userId),
      inArray(organizerMembers.role, ["owner", "admin"]),
    ));
  const organizerIds = [...new Set(memberships.map(({ organizerId }) => organizerId))];
  if (organizerIds.length === 0) {
    return {
      events: [],
      selectedEventId: null,
      period,
      summary: { salesKobo: 0, haduFeesKobo: 0, proceedsKobo: 0, payments: 0 },
      transactions: [],
    };
  }

  const eventRows = await database
    .select({ id: events.id, title: events.title })
    .from(events)
    .where(and(
      inArray(events.organizerId, organizerIds),
      eq(events.isDemo, false),
    ))
    .orderBy(asc(events.startsAt), asc(events.title));
  const selectedEventId = eventRows.find((event) => event.id === eventId)?.id ?? null;
  const periodStart = period === "all"
    ? undefined
    : new Date(Date.now() - Number(period.slice(0, -1)) * 24 * 60 * 60 * 1000);
  const filters = and(
    inArray(events.organizerId, organizerIds),
    eq(events.isDemo, false),
    eq(orders.status, "paid"),
    eq(payments.status, "successful"),
    isNotNull(payments.verifiedAt),
    selectedEventId ? eq(events.id, selectedEventId) : undefined,
    periodStart ? gte(payments.verifiedAt, periodStart) : undefined,
  );

  const [summary] = await database
    .select({
      salesKobo: sql<number>`COALESCE(SUM(${orders.subtotalKobo}), 0)::float8`,
      haduFeesKobo: sql<number>`COALESCE(SUM(${orders.haduFeeKobo}), 0)::float8`,
      proceedsKobo: sql<number>`COALESCE(SUM(${orders.subtotalKobo} - ${orders.haduFeeKobo}), 0)::float8`,
      payments: sql<number>`COUNT(*)::int`,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(events, eq(events.id, orders.eventId))
    .where(filters);

  const transactions = await database
    .select({
      id: payments.id,
      reference: payments.reference,
      verifiedAt: payments.verifiedAt,
      eventId: events.id,
      eventTitle: events.title,
      salesKobo: orders.subtotalKobo,
      haduFeesKobo: orders.haduFeeKobo,
      proceedsKobo: sql<number>`${orders.subtotalKobo} - ${orders.haduFeeKobo}`,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .innerJoin(events, eq(events.id, orders.eventId))
    .where(filters)
    .orderBy(desc(payments.verifiedAt), desc(payments.id))
    .limit(50);

  return {
    events: eventRows,
    selectedEventId,
    period,
    summary: summary ?? { salesKobo: 0, haduFeesKobo: 0, proceedsKobo: 0, payments: 0 },
    transactions,
  };
}
