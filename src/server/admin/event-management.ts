import "server-only";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
} from "drizzle-orm";
import { getYolaDateKey } from "@/features/events/date-utils";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import { EVENT_CATEGORIES, type EventCategory } from "@/features/events/types";
import { getDatabase, getTransactionalDatabase } from "@/server/db";
import {
  adminAuditLogs,
  events,
  orderItems,
  orders,
  organizers,
  ticketTypes,
  tickets,
} from "@/server/db/schema";
import { deleteEventPoster } from "@/server/storage/event-posters";

type AdminEventStatus =
  (typeof events.status.enumValues)[number];

type AdminTicketInput = {
  id?: string;
  name: string;
  priceNgn: number;
  quantity: number;
  salesStartDate: string | null;
  salesEndDate: string | null;
  minPerOrder: number;
  maxPerOrder: number;
  salesStartAt: Date | null;
  salesEndAt: Date | null;
};

type AdminEventInput = {
  title: string;
  aboutEvent: string;
  category: EventCategory;
  contactEmail: string | null;
  contactPhone: string | null;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  venueName: string;
  venueArea: string;
  startsAt: Date;
  endsAt: Date | null;
  ticketTypes: AdminTicketInput[];
};

export async function getAdminManagedEvents() {
  const database = getDatabase();
  const [rows, orderCounts] = await Promise.all([
    database
      .select({
        id: events.id,
        title: events.title,
        category: events.category,
        startsAt: events.startsAt,
        status: events.status,
        updatedAt: events.updatedAt,
        organizerName: organizers.displayName,
      })
      .from(events)
      .innerJoin(organizers, eq(organizers.id, events.organizerId))
      .orderBy(desc(events.updatedAt), asc(events.title)),
    database
      .select({ eventId: orders.eventId, value: count() })
      .from(orders)
      .groupBy(orders.eventId),
  ]);
  const countByEvent = new Map(
    orderCounts.map(({ eventId, value }) => [eventId, value]),
  );

  return rows.map((event) => ({
    ...event,
    orderCount: countByEvent.get(event.id) ?? 0,
  }));
}

export async function getAdminManagedEventForEdit(eventId: string) {
  const database = getDatabase();
  const [event] = await database
    .select({
      id: events.id,
      title: events.title,
      description: events.description,
      category: events.category,
      contactEmail: events.contactEmail,
      contactPhone: events.contactPhone,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      venueName: events.venueName,
      venueArea: events.venueArea,
      status: events.status,
      organizerName: organizers.displayName,
    })
    .from(events)
    .innerJoin(organizers, eq(organizers.id, events.organizerId))
    .where(eq(events.id, eventId))
    .limit(1);

  if (!event) {
    return null;
  }

  const rows = await database
    .select({
      id: ticketTypes.id,
      name: ticketTypes.name,
      priceNgn: ticketTypes.priceNgn,
      quantity: ticketTypes.quantity,
      soldQuantity: ticketTypes.soldQuantity,
      reservedQuantity: ticketTypes.reservedQuantity,
      salesStartAt: ticketTypes.salesStartAt,
      salesEndAt: ticketTypes.salesEndAt,
      minPerOrder: ticketTypes.minPerOrder,
      maxPerOrder: ticketTypes.maxPerOrder,
    })
    .from(ticketTypes)
    .where(eq(ticketTypes.eventId, eventId))
    .orderBy(asc(ticketTypes.createdAt), asc(ticketTypes.name));

  return {
    event: {
      ...event,
      startDate: getYolaDateKey(event.startsAt),
      startTime: formatYolaTime(event.startsAt),
      endDate: event.endsAt ? getYolaDateKey(event.endsAt) : "",
      endTime: event.endsAt ? formatYolaTime(event.endsAt) : "",
    },
    ticketTypes: rows.map((ticket) => ({
      ...ticket,
      salesStartDate: ticket.salesStartAt
        ? getYolaDateKey(ticket.salesStartAt)
        : null,
      salesEndDate: ticket.salesEndAt
        ? getYolaDateKey(ticket.salesEndAt)
        : null,
    })),
  };
}

export async function updateAdminEvent(
  request: Request,
  adminUserId: string,
  eventId: string,
) {
  const body = await readJsonBody(request);
  if (!body) {
    return apiError(400, "INVALID_EVENT", "Provide valid event details.");
  }

  const input = parseAdminEventInput(body);
  if (!input) {
    return apiError(
      400,
      "INVALID_EVENT",
      "Check the event details, contact information, schedule, and ticket types.",
    );
  }

  const database = getTransactionalDatabase();
  let result:
    | { kind: "updated"; slug: string; status: AdminEventStatus }
    | { kind: "missing" }
    | { kind: "invalid_ticket" }
    | { kind: "inventory" }
    | { kind: "ticket_in_use" };

  try {
    result = await database.transaction(async (transaction) => {
      const [event] = await transaction
        .select({ id: events.id, slug: events.slug, status: events.status })
        .from(events)
        .where(eq(events.id, eventId))
        .for("update")
        .limit(1);

      if (!event) {
        return { kind: "missing" as const };
      }

      const currentTickets = await transaction
        .select({
          id: ticketTypes.id,
          soldQuantity: ticketTypes.soldQuantity,
          reservedQuantity: ticketTypes.reservedQuantity,
        })
        .from(ticketTypes)
        .where(eq(ticketTypes.eventId, eventId))
        .for("update");
      const currentById = new Map(
        currentTickets.map((ticket) => [ticket.id, ticket]),
      );
      const submittedIds = new Set(
        input.ticketTypes.flatMap((ticket) => (ticket.id ? [ticket.id] : [])),
      );

      if (
        [...submittedIds].some((ticketId) => !currentById.has(ticketId))
      ) {
        return { kind: "invalid_ticket" as const };
      }

      for (const ticket of input.ticketTypes) {
        if (!ticket.id) {
          continue;
        }
        const current = currentById.get(ticket.id);
        if (
          current &&
          ticket.quantity < current.soldQuantity + current.reservedQuantity
        ) {
          return { kind: "inventory" as const };
        }
      }

      const removedIds = currentTickets
        .map((ticket) => ticket.id)
        .filter((ticketId) => !submittedIds.has(ticketId));
      if (removedIds.length > 0) {
        const [referencedOrderItem] = await transaction
          .select({ id: orderItems.id })
          .from(orderItems)
          .where(inArray(orderItems.ticketTypeId, removedIds))
          .limit(1);
        const [referencedTicket] = await transaction
          .select({ id: tickets.id })
          .from(tickets)
          .where(inArray(tickets.ticketTypeId, removedIds))
          .limit(1);

        if (referencedOrderItem || referencedTicket) {
          return { kind: "ticket_in_use" as const };
        }
      }

      await transaction
        .update(events)
        .set({
          title: input.title,
          summary: input.aboutEvent.slice(0, 280),
          description: input.aboutEvent,
          category: input.category,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          venueName: input.venueName,
          venueArea: input.venueArea,
          posterEyebrow: input.category,
          posterTitle: getPosterTitle(input.title),
          updatedAt: new Date(),
        })
        .where(eq(events.id, eventId));

      if (removedIds.length > 0) {
        await transaction
          .delete(ticketTypes)
          .where(
            and(
              eq(ticketTypes.eventId, eventId),
              inArray(ticketTypes.id, removedIds),
            ),
          );
      }

      for (const ticket of input.ticketTypes) {
        if (ticket.id) {
          await transaction
            .update(ticketTypes)
            .set({ name: `__admin_edit_${randomUUID()}` })
            .where(
              and(
                eq(ticketTypes.id, ticket.id),
                eq(ticketTypes.eventId, eventId),
              ),
            );
        }
      }

      for (const ticket of input.ticketTypes) {
        const ticketValues = {
          name: ticket.name,
          priceNgn: ticket.priceNgn,
          quantity: ticket.quantity,
          salesStartAt: ticket.salesStartAt,
          salesEndAt: ticket.salesEndAt,
          minPerOrder: ticket.minPerOrder,
          maxPerOrder: ticket.maxPerOrder,
          updatedAt: new Date(),
        };
        if (ticket.id) {
          await transaction
            .update(ticketTypes)
            .set(ticketValues)
            .where(
              and(
                eq(ticketTypes.id, ticket.id),
                eq(ticketTypes.eventId, eventId),
              ),
            );
        } else {
          await transaction.insert(ticketTypes).values({
            eventId,
            ...ticketValues,
          });
        }
      }

      await transaction.insert(adminAuditLogs).values({
        adminUserId,
        action: "event.updated",
        targetType: "event",
        targetId: eventId,
        note: "Updated event details and ticket types.",
      });

      return { kind: "updated" as const, slug: event.slug, status: event.status };
    });
  } catch (error) {
    if (isPostgresErrorCode(error, "23503")) {
      return apiError(
        409,
        "TICKET_TYPE_IN_USE",
        "A ticket type could not be removed because an order or ticket now references it.",
      );
    }
    if (isPostgresErrorCode(error, "23505")) {
      return apiError(
        409,
        "DUPLICATE_TICKET_TYPE",
        "Ticket type names must be unique for this event.",
      );
    }
    throw error;
  }

  if (result.kind === "missing") {
    return apiError(404, "EVENT_NOT_FOUND", "This event could not be found.");
  }
  if (result.kind === "invalid_ticket") {
    return apiError(
      400,
      "INVALID_TICKET_TYPE",
      "One or more ticket types do not belong to this event.",
    );
  }
  if (result.kind === "inventory") {
    return apiError(
      409,
      "TICKET_INVENTORY_TOO_LOW",
      "Ticket quantity cannot be lower than tickets already sold or reserved.",
    );
  }
  if (result.kind === "ticket_in_use") {
    return apiError(
      409,
      "TICKET_TYPE_IN_USE",
      "Ticket types referenced by an order or ticket cannot be removed.",
    );
  }

  revalidateEventPaths(result.slug);
  return Response.json({
    data: { id: eventId, status: result.status },
    meta: { version: "v1" },
  });
}

export async function changeAdminEventAvailability(
  adminUserId: string,
  eventId: string,
  action: unknown,
) {
  if (action !== "pause" && action !== "resume") {
    return apiError(400, "INVALID_ACTION", "Choose pause or resume.");
  }

  const previousStatus = action === "pause" ? "published" : "paused";
  const nextStatus = action === "pause" ? "paused" : "published";
  const database = getTransactionalDatabase();
  const result = await database.transaction(async (transaction) => {
    const [event] = await transaction
      .select({ id: events.id, slug: events.slug })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.status, previousStatus)))
      .for("update")
      .limit(1);

    if (!event) {
      return null;
    }

    await transaction
      .update(events)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(events.id, eventId));
    await transaction.insert(adminAuditLogs).values({
      adminUserId,
      action: action === "pause" ? "event.paused" : "event.resumed",
      targetType: "event",
      targetId: eventId,
    });

    return event;
  });

  if (!result) {
    return apiError(
      409,
      "EVENT_STATUS_CHANGED",
      action === "pause"
        ? "Only a published event can be paused."
        : "Only a paused event can be resumed.",
    );
  }

  revalidateEventPaths(result.slug);
  return Response.json({
    data: { id: eventId, status: nextStatus },
    meta: { version: "v1" },
  });
}

export async function deleteAdminEvent(adminUserId: string, eventId: string) {
  const database = getTransactionalDatabase();
  let result:
    | { kind: "deleted"; slug: string; posterImageKey: string | null }
    | { kind: "missing" }
    | { kind: "has_orders" };

  try {
    result = await database.transaction(async (transaction) => {
      const [event] = await transaction
        .select({
          id: events.id,
          slug: events.slug,
          title: events.title,
          posterImageKey: events.posterImageKey,
        })
        .from(events)
        .where(eq(events.id, eventId))
        .for("update")
        .limit(1);

      if (!event) {
        return { kind: "missing" as const };
      }

      const [existingOrder] = await transaction
        .select({ id: orders.id })
        .from(orders)
        .where(eq(orders.eventId, eventId))
        .limit(1);
      if (existingOrder) {
        return { kind: "has_orders" as const };
      }

      await transaction.insert(adminAuditLogs).values({
        adminUserId,
        action: "event.deleted",
        targetType: "event",
        targetId: eventId,
        note: event.title,
      });
      await transaction.delete(events).where(eq(events.id, eventId));

      return {
        kind: "deleted" as const,
        slug: event.slug,
        posterImageKey: event.posterImageKey,
      };
    });
  } catch (error) {
    if (isPostgresErrorCode(error, "23503")) {
      return apiError(
        409,
        "EVENT_HAS_ORDERS",
        "This event has order or ticket records and cannot be deleted. Pause it instead.",
      );
    }
    throw error;
  }

  if (result.kind === "missing") {
    return apiError(404, "EVENT_NOT_FOUND", "This event could not be found.");
  }
  if (result.kind === "has_orders") {
    return apiError(
      409,
      "EVENT_HAS_ORDERS",
      "This event has order history and cannot be deleted. Pause it instead.",
    );
  }

  if (result.posterImageKey) {
    try {
      await deleteEventPoster(result.posterImageKey);
    } catch {
      return apiError(
        500,
        "POSTER_CLEANUP_FAILED",
        "The event was deleted, but its poster could not be removed from storage. Contact support to clean up the unused image.",
      );
    }
  }

  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath(`/events/${result.slug}`);
  revalidatePath("/admin/manage-events");
  return Response.json({
    data: { id: eventId, deleted: true },
    meta: { version: "v1" },
  });
}

function parseAdminEventInput(value: Record<string, unknown>): AdminEventInput | null {
  const contactEmail =
    typeof value.contactEmail === "string" ? value.contactEmail.trim() : null;
  const rawPhone =
    typeof value.contactPhone === "string" ? value.contactPhone.trim() : null;
  const contactPhone = rawPhone
    ? normalizeNigerianPhoneNumber(rawPhone)
    : null;
  if (
    !isText(value.title, 2, 180) ||
    !isText(value.aboutEvent, 10, 5000) ||
    typeof value.category !== "string" ||
    !isEventCategory(value.category) ||
    (contactEmail !== null && contactEmail !== "" && !isEmail(contactEmail)) ||
    (rawPhone !== null && rawPhone !== "" && !contactPhone) ||
    typeof value.startDate !== "string" ||
    typeof value.startTime !== "string" ||
    typeof value.endDate !== "string" ||
    typeof value.endTime !== "string" ||
    !isText(value.venueName, 2, 180) ||
    !isText(value.venueArea, 2, 120) ||
    !Array.isArray(value.ticketTypes) ||
    value.ticketTypes.length === 0
  ) {
    return null;
  }

  const startsAt = parseYolaDateTime(value.startDate, value.startTime);
  const hasEndDate = Boolean(value.endDate);
  const hasEndTime = Boolean(value.endTime);
  const endsAt =
    hasEndDate && hasEndTime
      ? parseYolaDateTime(value.endDate, value.endTime)
      : null;
  if (
    !startsAt ||
    hasEndDate !== hasEndTime ||
    (hasEndDate && !endsAt) ||
    (endsAt && endsAt <= startsAt)
  ) {
    return null;
  }

  const parsedTickets: AdminTicketInput[] = [];
  const names = new Set<string>();
  for (const rawTicket of value.ticketTypes) {
    if (!isRecord(rawTicket)) {
      return null;
    }
    const ticket = parseAdminTicketInput(rawTicket);
    if (!ticket || names.has(ticket.name.toLowerCase())) {
      return null;
    }
    names.add(ticket.name.toLowerCase());
    parsedTickets.push(ticket);
  }

  return {
    title: value.title.trim(),
    aboutEvent: value.aboutEvent.trim(),
    category: value.category,
    contactEmail: contactEmail || null,
    contactPhone,
    startDate: value.startDate,
    startTime: value.startTime,
    endDate: value.endDate,
    endTime: value.endTime,
    venueName: value.venueName.trim(),
    venueArea: value.venueArea.trim(),
    startsAt,
    endsAt,
    ticketTypes: parsedTickets,
  };
}

function parseAdminTicketInput(value: Record<string, unknown>): AdminTicketInput | null {
  const id = value.id;
  const name = value.name;
  const priceNgn = value.priceNgn;
  const quantity = value.quantity;
  const salesStartDate = value.salesStartDate;
  const salesEndDate = value.salesEndDate;
  const minPerOrder = value.minPerOrder;
  const maxPerOrder = value.maxPerOrder;
  if (
    (id !== undefined && (typeof id !== "string" || !isUuid(id))) ||
    !isText(name, 2, 120) ||
    !isNonnegativeInteger(priceNgn) ||
    !isPositiveInteger(quantity) ||
    !isPositiveInteger(minPerOrder) ||
    !isPositiveInteger(maxPerOrder) ||
    maxPerOrder < minPerOrder ||
    (salesStartDate !== null && typeof salesStartDate !== "string") ||
    (salesEndDate !== null && typeof salesEndDate !== "string")
  ) {
    return null;
  }

  const salesStartAt =
    typeof salesStartDate === "string"
      ? parseYolaDateTime(salesStartDate, "00:00")
      : null;
  const salesEndAt =
    typeof salesEndDate === "string"
      ? parseYolaDateTime(salesEndDate, "23:59")
      : null;
  if (
    (salesStartDate !== null && !salesStartAt) ||
    (salesEndDate !== null && !salesEndAt) ||
    (salesStartAt && salesEndAt && salesEndAt <= salesStartAt)
  ) {
    return null;
  }

  return {
    ...(typeof id === "string" ? { id } : {}),
    name: name.trim(),
    priceNgn,
    quantity,
    salesStartDate:
      typeof salesStartDate === "string" ? salesStartDate : null,
    salesEndDate: typeof salesEndDate === "string" ? salesEndDate : null,
    minPerOrder,
    maxPerOrder,
    salesStartAt,
    salesEndAt,
  };
}

async function readJsonBody(request: Request) {
  try {
    const value: unknown = await request.json();
    return isRecord(value) ? value : null;
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return null;
    }
    throw error;
  }
}

function revalidateEventPaths(slug: string) {
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath(`/events/${slug}`);
  revalidatePath("/admin/manage-events");
}

function parseYolaDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }
  const parsed = new Date(`${date}T${time}:00+01:00`);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).formatToParts(parsed);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}` === date &&
    `${values.hour}:${values.minute}` === time
    ? parsed
    : null;
}

function formatYolaTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function getPosterTitle(title: string) {
  const words = title.split(/\s+/);
  if (words.length < 2) {
    return [title];
  }
  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(" "), words.slice(middle).join(" ")];
}

function isEmail(value: string) {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isEventCategory(value: string): value is EventCategory {
  return (EVENT_CATEGORIES as readonly string[]).includes(value);
}

function isText(value: unknown, minLength: number, maxLength: number): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= minLength &&
    value.trim().length <= maxLength
  );
}

function isNonnegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 2_147_483_647
  );
}

function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 1 &&
    value <= 2_147_483_647
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function isPostgresErrorCode(error: unknown, code: string) {
  return isRecord(error) && "code" in error && error.code === code;
}

function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message }, meta: { version: "v1" } }, {
    status,
  });
}
