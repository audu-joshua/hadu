import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  sql,
  sum,
} from "drizzle-orm";
import { getDatabase } from "@/server/db";
import {
  adminAuditLogs,
  events,
  orders,
  organizers,
  ticketTypes,
} from "@/server/db/schema";
import { getEventPosterUrl } from "@/server/storage/event-posters";

export async function getAdminReviewCounts() {
  const database = getDatabase();
  const [pendingEventCount, pendingOrganizerCount] = await Promise.all([
    database
      .select({ value: count() })
      .from(events)
      .where(eq(events.status, "pending_review")),
    database
      .select({ value: count() })
      .from(organizers)
      .where(eq(organizers.status, "pending_review")),
  ]);

  return {
    pendingEventCount: pendingEventCount[0]?.value ?? 0,
    pendingOrganizerCount: pendingOrganizerCount[0]?.value ?? 0,
  };
}

export async function getAdminRecentActions() {
  return getDatabase()
    .select({
      id: adminAuditLogs.id,
      adminUserId: adminAuditLogs.adminUserId,
      action: adminAuditLogs.action,
      targetType: adminAuditLogs.targetType,
      targetId: adminAuditLogs.targetId,
      note: adminAuditLogs.note,
      createdAt: adminAuditLogs.createdAt,
    })
    .from(adminAuditLogs)
    .orderBy(desc(adminAuditLogs.createdAt))
    .limit(20);
}

export async function getAdminEventReviewQueue() {
  const rows = await getDatabase()
    .select({
      id: events.id,
      slug: events.slug,
      title: events.title,
      summary: events.summary,
      category: events.category,
      startsAt: events.startsAt,
      venueName: events.venueName,
      venueArea: events.venueArea,
      posterImageKey: events.posterImageKey,
      posterTheme: events.posterTheme,
      posterEyebrow: events.posterEyebrow,
      posterTitle: events.posterTitle,
      createdAt: events.createdAt,
      reviewNote: events.reviewNote,
      organizerId: organizers.id,
      organizerName: organizers.displayName,
      organizerSlug: organizers.slug,
    })
    .from(events)
    .innerJoin(organizers, eq(organizers.id, events.organizerId))
    .where(eq(events.status, "pending_review"))
    .orderBy(asc(events.createdAt))
    .limit(50);

  return rows.map(({ posterImageKey, ...event }) => ({
    ...event,
    posterImageUrl: posterImageKey ? getEventPosterUrl(posterImageKey) : null,
  }));
}

export async function getAdminEventReviewDetail(eventId: string) {
  const database = getDatabase();
  const [event] = await database
    .select({
      id: events.id,
      slug: events.slug,
      title: events.title,
      summary: events.summary,
      description: events.description,
      category: events.category,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      contactEmail: events.contactEmail,
      contactPhone: events.contactPhone,
      venueName: events.venueName,
      venueArea: events.venueArea,
      posterImageKey: events.posterImageKey,
      posterTheme: events.posterTheme,
      posterEyebrow: events.posterEyebrow,
      posterTitle: events.posterTitle,
      status: events.status,
      reviewNote: events.reviewNote,
      createdAt: events.createdAt,
      updatedAt: events.updatedAt,
      organizerId: organizers.id,
      organizerName: organizers.displayName,
      organizerSlug: organizers.slug,
      organizerStatus: organizers.status,
    })
    .from(events)
    .innerJoin(organizers, eq(organizers.id, events.organizerId))
    .where(eq(events.id, eventId))
    .limit(1);

  if (!event) {
    return null;
  }

  const ticketRows = await database
    .select({
      id: ticketTypes.id,
      name: ticketTypes.name,
      priceNgn: ticketTypes.priceNgn,
      quantity: ticketTypes.quantity,
      soldQuantity: ticketTypes.soldQuantity,
      reservedQuantity: ticketTypes.reservedQuantity,
      minPerOrder: ticketTypes.minPerOrder,
      maxPerOrder: ticketTypes.maxPerOrder,
      salesStartAt: ticketTypes.salesStartAt,
      salesEndAt: ticketTypes.salesEndAt,
    })
    .from(ticketTypes)
    .where(eq(ticketTypes.eventId, eventId))
    .orderBy(asc(ticketTypes.createdAt), asc(ticketTypes.name));

  const { posterImageKey, ...eventDetails } = event;
  return {
    ...eventDetails,
    posterImageUrl: posterImageKey ? getEventPosterUrl(posterImageKey) : null,
    ticketTypes: ticketRows.map((ticket) => ({
      ...ticket,
      availableQuantity:
        ticket.quantity - ticket.soldQuantity - ticket.reservedQuantity,
    })),
  };
}

export async function getAdminOrganizerReviewQueue() {
  const database = getDatabase();
  const [pendingOrganizers, verifiedOrganizers] = await Promise.all([
    database
      .select({
        id: organizers.id,
        slug: organizers.slug,
        displayName: organizers.displayName,
        contactPhone: organizers.contactPhone,
        createdAt: organizers.createdAt,
        reviewNote: organizers.reviewNote,
      })
      .from(organizers)
      .where(eq(organizers.status, "pending_review"))
      .orderBy(asc(organizers.createdAt))
      .limit(50),
    database
      .select({
        id: organizers.id,
        slug: organizers.slug,
        displayName: organizers.displayName,
        contactPhone: organizers.contactPhone,
        paystackSubaccountCode: organizers.paystackSubaccountCode,
        paystackSubaccountMode: organizers.paystackSubaccountMode,
        createdAt: organizers.createdAt,
      })
      .from(organizers)
      .where(eq(organizers.status, "verified"))
      .orderBy(asc(organizers.displayName))
      .limit(100),
  ]);

  return { pendingOrganizers, verifiedOrganizers };
}

export async function getAdminDashboardOverview(now = new Date()) {
  const database = getDatabase();
  const chartStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1),
  );
  const monthExpression = sql`date_trunc('month', ${orders.createdAt})`;
  const paidOrdersFilter = and(
    eq(orders.status, "paid"),
    eq(events.isDemo, false),
  );

  const [
    activeEvents,
    verifiedOrganizers,
    paidOrderTotals,
    monthlySalesRows,
    topEvents,
  ] = await Promise.all([
    database
      .select({ value: count() })
      .from(events)
      .innerJoin(organizers, eq(events.organizerId, organizers.id))
      .where(
        and(
          eq(events.status, "published"),
          eq(events.isDemo, false),
          eq(organizers.status, "verified"),
          gte(events.startsAt, now),
        ),
      ),
    database
      .select({ value: count() })
      .from(organizers)
      .where(and(eq(organizers.status, "verified"), eq(organizers.isDemo, false))),
    database
      .select({
        orderCount: count(),
        ticketValueKobo: sum(orders.subtotalKobo),
        grossCommissionKobo: sum(orders.haduFeeKobo),
        paystackFeesKobo: sum(orders.providerFeeKobo),
        netCommissionKobo: sql<number>`coalesce(sum(
          CASE
            WHEN ${orders.totalKobo} = 0 THEN 0
            WHEN ${orders.providerFeeKobo} IS NOT NULL
              THEN ${orders.haduFeeKobo} - ${orders.providerFeeKobo}
            ELSE 0
          END
        ), 0)`,
        unknownProviderFeeOrderCount: sql<number>`count(*) FILTER (
          WHERE ${orders.totalKobo} > 0
            AND ${orders.providerFeeKobo} IS NULL
        )`,
      })
      .from(orders)
      .innerJoin(events, eq(orders.eventId, events.id))
      .where(paidOrdersFilter),
    database
      .select({
        month: sql<string>`to_char(${monthExpression}, 'YYYY-MM')`,
        orderCount: count(),
        ticketValueKobo: sum(orders.subtotalKobo),
      })
      .from(orders)
      .innerJoin(events, eq(orders.eventId, events.id))
      .where(and(paidOrdersFilter, gte(orders.createdAt, chartStart)))
      .groupBy(monthExpression)
      .orderBy(monthExpression),
    database
      .select({
        id: events.id,
        slug: events.slug,
        title: events.title,
        orderCount: count(),
        ticketValueKobo: sum(orders.subtotalKobo),
      })
      .from(orders)
      .innerJoin(events, eq(orders.eventId, events.id))
      .where(paidOrdersFilter)
      .groupBy(events.id, events.slug, events.title)
      .orderBy(sql`sum(${orders.subtotalKobo}) desc`)
      .limit(5),
  ]);

  const monthlySalesByMonth = new Map(
    monthlySalesRows.map((row) => [
      row.month,
      {
        orderCount: row.orderCount,
        ticketValueKobo: Number(row.ticketValueKobo ?? 0),
      },
    ]),
  );
  const monthlySales = Array.from({ length: 6 }, (_, index) => {
    const monthDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + index, 1),
    );
    const month = monthDate.toISOString().slice(0, 7);
    const values = monthlySalesByMonth.get(month);

    return {
      month,
      label: new Intl.DateTimeFormat("en-NG", {
        month: "short",
        timeZone: "UTC",
      }).format(monthDate),
      orderCount: values?.orderCount ?? 0,
      ticketValueKobo: values?.ticketValueKobo ?? 0,
    };
  });

  return {
    activeEventCount: activeEvents[0]?.value ?? 0,
    verifiedOrganizerCount: verifiedOrganizers[0]?.value ?? 0,
    paidOrderCount: paidOrderTotals[0]?.orderCount ?? 0,
    paidTicketValueKobo: Number(paidOrderTotals[0]?.ticketValueKobo ?? 0),
    grossCommissionKobo: Number(
      paidOrderTotals[0]?.grossCommissionKobo ?? 0,
    ),
    paystackFeesKobo: Number(paidOrderTotals[0]?.paystackFeesKobo ?? 0),
    netCommissionKobo: Number(paidOrderTotals[0]?.netCommissionKobo ?? 0),
    unknownProviderFeeOrderCount: Number(
      paidOrderTotals[0]?.unknownProviderFeeOrderCount ?? 0,
    ),
    monthlySales,
    topEvents: topEvents.map((event) => ({
      ...event,
      ticketValueKobo: Number(event.ticketValueKobo ?? 0),
    })),
  };
}
