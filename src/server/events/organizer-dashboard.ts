import "server-only";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { getYolaDateKey } from "@/features/events/date-utils";
import type { CreateEventDraft } from "@/features/events/create-event-draft";
import type { EventCategory } from "@/features/events/types";
import {
  getOrganizerMemberships,
  type OrganizerMembershipSummary,
} from "@/server/auth/authorization";
import { getDatabase } from "@/server/db";
import {
  events,
  organizerMembers,
  organizers,
  ticketTypes,
  eventStatusEnum,
  organizerStatusEnum,
} from "@/server/db/schema";
import { getEventPosterUrl } from "@/server/storage/event-posters";

export type OrganizerDashboardEvent = {
  id: string;
  slug: string;
  title: string;
  category: EventCategory;
  startsAt: Date;
  venueName: string;
  venueArea: string;
  status: (typeof eventStatusEnum.enumValues)[number];
  reviewNote: string | null;
  updatedAt: Date;
  organizerName: string;
  organizerStatus: (typeof organizerStatusEnum.enumValues)[number];
  ticketTypeCount: number;
  ticketCapacity: number;
};

export type OrganizerDashboardData = {
  memberships: OrganizerMembershipSummary[];
  events: OrganizerDashboardEvent[];
};

export async function getOrganizerDashboardData(
  userId: string,
): Promise<OrganizerDashboardData> {
  const memberships = await getOrganizerMemberships(userId);
  const managedOrganizerIds = memberships
    .filter((membership) => membership.role === "owner" || membership.role === "admin")
    .map((membership) => membership.organizerId);

  if (managedOrganizerIds.length === 0) {
    return { memberships, events: [] };
  }

  const rows = await getDatabase()
    .select({
      id: events.id,
      slug: events.slug,
      title: events.title,
      category: events.category,
      startsAt: events.startsAt,
      venueName: events.venueName,
      venueArea: events.venueArea,
      status: events.status,
      reviewNote: events.reviewNote,
      updatedAt: events.updatedAt,
      organizerName: organizers.displayName,
      organizerStatus: organizers.status,
    })
    .from(events)
    .innerJoin(organizers, eq(events.organizerId, organizers.id))
    .where(inArray(events.organizerId, managedOrganizerIds))
    .orderBy(desc(events.updatedAt), desc(events.createdAt));

  if (rows.length === 0) {
    return { memberships, events: [] };
  }

  const ticketRows = await getDatabase()
    .select({
      eventId: ticketTypes.eventId,
      quantity: ticketTypes.quantity,
    })
    .from(ticketTypes)
    .where(inArray(ticketTypes.eventId, rows.map((event) => event.id)));
  const ticketsByEvent = new Map<string, { count: number; capacity: number }>();

  for (const ticket of ticketRows) {
    const current = ticketsByEvent.get(ticket.eventId) ?? {
      count: 0,
      capacity: 0,
    };
    current.count += 1;
    current.capacity += ticket.quantity;
    ticketsByEvent.set(ticket.eventId, current);
  }

  return {
    memberships,
    events: rows.map((event) => {
      const ticketSummary = ticketsByEvent.get(event.id);
      return {
        ...event,
        ticketTypeCount: ticketSummary?.count ?? 0,
        ticketCapacity: ticketSummary?.capacity ?? 0,
      };
    }),
  };
}

export async function getEditableOrganizerEvent(
  userId: string,
  eventId: string,
): Promise<CreateEventDraft | null> {
  const [event] = await getDatabase()
    .select({
      id: events.id,
      slug: events.slug,
      status: events.status,
      title: events.title,
      description: events.description,
      category: events.category,
      contactEmail: events.contactEmail,
      contactPhone: events.contactPhone,
      startsAt: events.startsAt,
      endsAt: events.endsAt,
      venueName: events.venueName,
      venueArea: events.venueArea,
      posterImageKey: events.posterImageKey,
    })
    .from(events)
    .innerJoin(
      organizerMembers,
      eq(organizerMembers.organizerId, events.organizerId),
    )
    .where(
      and(
        eq(events.id, eventId),
        inArray(events.status, ["draft", "changes_requested"]),
        eq(organizerMembers.userId, userId),
        inArray(organizerMembers.role, ["owner", "admin"]),
      ),
    )
    .limit(1);

  if (!event) {
    return null;
  }

  const draftId = event.slug.match(
    /([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/i,
  )?.[1];
  if (!draftId) {
    return null;
  }

  const tickets = await getDatabase()
    .select({
      name: ticketTypes.name,
      priceNgn: ticketTypes.priceNgn,
      quantity: ticketTypes.quantity,
      salesStartAt: ticketTypes.salesStartAt,
      salesEndAt: ticketTypes.salesEndAt,
      minPerOrder: ticketTypes.minPerOrder,
      maxPerOrder: ticketTypes.maxPerOrder,
    })
    .from(ticketTypes)
    .where(eq(ticketTypes.eventId, event.id))
    .orderBy(asc(ticketTypes.createdAt), asc(ticketTypes.name));

  return {
    draftId,
    title: event.title,
    aboutEvent: event.description,
    category: event.category,
    contactEmail: event.contactEmail ?? "",
    contactPhone: event.contactPhone ?? "",
    startDate: getYolaDateKey(event.startsAt),
    startTime: formatYolaTime(event.startsAt),
    endDate: event.endsAt ? getYolaDateKey(event.endsAt) : "",
    endTime: event.endsAt ? formatYolaTime(event.endsAt) : "",
    venueName: event.venueName,
    venueArea: event.venueArea,
    ticketTypes: tickets.map((ticket) => ({
      name: ticket.name,
      priceNgn: ticket.priceNgn,
      quantity: ticket.quantity,
      salesStartDate: ticket.salesStartAt
        ? getYolaDateKey(ticket.salesStartAt)
        : null,
      salesEndDate: ticket.salesEndAt
        ? getYolaDateKey(ticket.salesEndAt)
        : null,
      minPerOrder: ticket.minPerOrder,
      maxPerOrder: ticket.maxPerOrder,
    })),
    savedEvent: {
      id: event.id,
      slug: event.slug,
      status:
        event.status === "changes_requested"
          ? "changes_requested"
          : "draft",
      posterImageUrl: event.posterImageKey
        ? getEventPosterUrl(event.posterImageKey)
        : null,
    },
  };
}

function formatYolaTime(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Africa/Lagos",
  }).format(date);
}
