import "server-only";
import { and, asc, count, eq, inArray, sql } from "drizzle-orm";
import { getDatabase } from "@/server/db";
import { events, organizerMembers, orders, payments, tickets } from "@/server/db/schema";

export async function getOrganizerPerformance(userId: string, eventId?: string) {
  const database = getDatabase();
  const memberships = await database.select({ organizerId: organizerMembers.organizerId })
    .from(organizerMembers).where(and(
      eq(organizerMembers.userId, userId),
      inArray(organizerMembers.role, ["owner", "admin"]),
    ));
  const organizerIds = [...new Set(memberships.map((item) => item.organizerId))];
  if (!organizerIds.length) return { events: [], selectedEventId: null, sold: 0, checkedIn: 0, checkInRate: 0, grossSalesKobo: 0, paidOrders: 0 };

  const eventRows = await database.select({ id: events.id, title: events.title })
    .from(events).where(and(
      inArray(events.organizerId, organizerIds),
      inArray(events.status, ["published", "paused", "completed"]),
      eq(events.isDemo, false),
    ))
    .orderBy(asc(events.startsAt), asc(events.title));
  const selectedEventId = eventRows.find((event) => event.id === eventId)?.id ?? eventRows[0]?.id ?? null;
  if (!selectedEventId) return { events: eventRows, selectedEventId, sold: 0, checkedIn: 0, checkInRate: 0, grossSalesKobo: 0, paidOrders: 0 };

  const [soldRow] = await database.select({ total: count() }).from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .where(and(
      eq(tickets.eventId, selectedEventId),
      eq(orders.status, "paid"),
      inArray(tickets.status, ["valid", "checked_in"]),
    ));
  const [checkedRow] = await database.select({ total: count() }).from(tickets)
    .innerJoin(orders, eq(orders.id, tickets.orderId))
    .where(and(
      eq(tickets.eventId, selectedEventId),
      eq(orders.status, "paid"),
      eq(tickets.status, "checked_in"),
    ));
  const [salesRow] = await database.select({
    grossSalesKobo: sql<number>`COALESCE(SUM(${orders.subtotalKobo}), 0)::int`,
    paidOrders: count(),
  }).from(orders).innerJoin(payments, eq(payments.orderId, orders.id))
    .where(and(
      eq(orders.eventId, selectedEventId),
      eq(orders.status, "paid"),
      eq(payments.status, "successful"),
    ));
  const sold = soldRow?.total ?? 0;
  const checkedIn = checkedRow?.total ?? 0;
  return {
    events: eventRows,
    selectedEventId,
    sold,
    checkedIn,
    checkInRate: sold ? Math.round((checkedIn / sold) * 100) : 0,
    grossSalesKobo: salesRow?.grossSalesKobo ?? 0,
    paidOrders: salesRow?.paidOrders ?? 0,
  };
}
