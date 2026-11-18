import "server-only";
import { randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import {
  EVENT_CATEGORIES,
  type EventCategory,
} from "@/features/events/types";
import type { CreateEventTicketDraft } from "@/features/events/create-event-draft";
import { getRequestUser } from "@/server/auth/authorization";
import { getTransactionalDatabase } from "@/server/db";
import {
  events,
  organizerMembers,
  organizers,
  ticketTypes,
} from "@/server/db/schema";
import {
  deleteEventPoster,
  getEventPosterUrl,
  uploadEventPoster,
} from "@/server/storage/event-posters";

type CreateEventPayload = {
  draftId: string;
  title: string;
  aboutEvent: string;
  category: EventCategory;
  contactEmail: string;
  contactPhone: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  venueName: string;
  venueArea: string;
  ticketTypes: CreateEventTicketPayload[];
};

type CreateEventTicketPayload = Omit<
  CreateEventTicketDraft,
  "salesStartDate" | "salesEndDate"
> & {
  salesStartAt: Date | null;
  salesEndAt: Date | null;
};

const MAX_POSTER_SIZE = 4 * 1024 * 1024;
const allowedPosterTypes = ["image/jpeg", "image/png", "image/webp"];

export async function createEvent(request: Request) {
  const user = await getRequestUser(request);
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Sign in to save this event draft.");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError) {
      return apiError(400, "INVALID_FORM", "The event details could not be read.");
    }

    throw error;
  }

  const eventValue = formData.get("event");
  if (typeof eventValue !== "string") {
    return apiError(400, "INVALID_EVENT", "Add your event details and try again.");
  }

  let body: unknown;
  try {
    body = JSON.parse(eventValue);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return apiError(400, "INVALID_JSON", "The event details are not valid JSON.");
    }

    throw error;
  }

  const payload = parseCreateEventPayload(body);
  if (!payload) {
    return apiError(
      400,
      "INVALID_EVENT",
      "Check the event details and make sure all required fields are valid.",
    );
  }

  const startsAt = parseYolaDateTime(payload.startDate, payload.startTime);
  const endsAt =
    payload.endDate && payload.endTime
      ? parseYolaDateTime(payload.endDate, payload.endTime)
      : null;
  if (!startsAt || (payload.endDate && !endsAt) || startsAt <= new Date()) {
    return apiError(
      400,
      "INVALID_EVENT_DATE",
      "Choose a valid event date and a start time in the future.",
    );
  }

  if (endsAt && endsAt <= startsAt) {
    return apiError(
      400,
      "INVALID_EVENT_DATE",
      "The event end time must be after its start time.",
    );
  }

  const posterValue = formData.get("poster");
  if (posterValue !== null && !(posterValue instanceof File)) {
    return apiError(400, "INVALID_POSTER", "Choose a valid event image.");
  }

  const posterFile: File | null =
    posterValue instanceof File ? posterValue : null;
  const posterError = posterFile ? await validatePosterFile(posterFile) : null;
  if (posterError) {
    return apiError(400, "INVALID_POSTER", posterError);
  }

  const database = getTransactionalDatabase();
  const slug = `${slugify(payload.title).slice(0, 100) || "event"}-${payload.draftId}`;
  const [existingEvent] = await database
    .select({
      id: events.id,
      slug: events.slug,
      status: events.status,
      posterImageKey: events.posterImageKey,
    })
    .from(events)
    .innerJoin(
      organizerMembers,
      eq(organizerMembers.organizerId, events.organizerId),
    )
    .where(
      and(
        eq(events.slug, slug),
        eq(organizerMembers.userId, user.id),
      ),
    )
    .limit(1);

  if (existingEvent) {
    return Response.json({
      data: {
        id: existingEvent.id,
        slug: existingEvent.slug,
        status: existingEvent.status,
        posterImageUrl: existingEvent.posterImageKey
          ? getEventPosterUrl(existingEvent.posterImageKey)
          : null,
      },
      meta: { version: "v1" },
    });
  }

  let uploadedPoster: { key: string; url: string } | null = null;
  if (posterFile) {
    try {
      uploadedPoster = await uploadEventPoster(
        user.id,
        payload.draftId,
        posterFile.type,
        new Uint8Array(await posterFile.arrayBuffer()),
      );
    } catch {
      return apiError(
        502,
        "POSTER_UPLOAD_FAILED",
        "We could not upload your event image. Your draft is still in this browser; please try again.",
      );
    }
  }

  let savedEvent: { id: string; slug: string };
  try {
    savedEvent = await database.transaction(async (transaction) => {
      const memberships = await transaction
        .select({
          organizerId: organizerMembers.organizerId,
          contactPhone: organizers.contactPhone,
        })
        .from(organizerMembers)
        .innerJoin(
          organizers,
          eq(organizers.id, organizerMembers.organizerId),
        )
        .where(
          and(
            eq(organizerMembers.userId, user.id),
            inArray(organizerMembers.role, ["owner", "admin"]),
          ),
        )
        .orderBy(asc(organizers.displayName));

      let organizerId = memberships[0]?.organizerId;
      if (!organizerId) {
        const accountName =
          "name" in user && typeof user.name === "string"
            ? user.name.trim()
            : "";
        const organizerName = accountName || `${payload.title} host`;
        const organizerSlug = `${slugify(organizerName).slice(0, 100) || "organizer"}-${randomUUID().slice(0, 8)}`;
        const [organizer] = await transaction
          .insert(organizers)
          .values({
            slug: organizerSlug,
            displayName: organizerName,
            contactPhone: payload.contactPhone,
            status: "unverified",
          })
          .returning({ id: organizers.id });

        organizerId = organizer.id;
        await transaction.insert(organizerMembers).values({
          organizerId,
          userId: user.id,
          role: "owner",
        });
      } else if (memberships[0].contactPhone === null) {
        await transaction
          .update(organizers)
          .set({ contactPhone: payload.contactPhone, updatedAt: new Date() })
          .where(
            and(
              eq(organizers.id, organizerId),
              isNull(organizers.contactPhone),
            ),
          );
      }

      const [event] = await transaction
        .insert(events)
        .values({
          organizerId,
          slug,
          title: payload.title,
          summary: payload.aboutEvent.slice(0, 280),
          description: payload.aboutEvent,
          category: payload.category,
          startsAt,
          endsAt,
          contactEmail: payload.contactEmail,
          contactPhone: payload.contactPhone,
          venueName: payload.venueName,
          venueArea: payload.venueArea,
          posterImageKey: uploadedPoster?.key ?? null,
          posterTheme: "sunset",
          posterEyebrow: payload.category,
          posterTitle: getPosterTitle(payload.title),
          status: "draft",
        })
        .returning({ id: events.id, slug: events.slug });

      await transaction.insert(ticketTypes).values(
        payload.ticketTypes.map((ticket) => ({
          eventId: event.id,
          name: ticket.name,
          priceNgn: ticket.priceNgn,
          quantity: ticket.quantity,
          salesStartAt: ticket.salesStartAt,
          salesEndAt: ticket.salesEndAt,
          minPerOrder: ticket.minPerOrder,
          maxPerOrder: ticket.maxPerOrder,
        })),
      );

      return event;
    });
  } catch {
    if (uploadedPoster) {
      try {
        await deleteEventPoster(uploadedPoster.key);
      } catch {
        return apiError(
          500,
          "EVENT_SAVE_FAILED",
          "The event could not be saved, and its uploaded image could not be cleaned up. Please contact support before retrying.",
        );
      }
    }

    return apiError(
      500,
      "EVENT_SAVE_FAILED",
      "We could not save your event. Your draft is still in this browser; please try again.",
    );
  }

  return Response.json(
    {
      data: {
        ...savedEvent,
        status: "draft",
        posterImageUrl: uploadedPoster?.url ?? null,
      },
      meta: { version: "v1" },
    },
    { status: 201 },
  );
}

export async function updateEventDraft(request: Request, eventId: string) {
  const user = await getRequestUser(request);
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Sign in to update this event draft.");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch (error) {
    if (error instanceof TypeError || error instanceof SyntaxError) {
      return apiError(400, "INVALID_FORM", "The event details could not be read.");
    }

    throw error;
  }

  const eventValue = formData.get("event");
  if (typeof eventValue !== "string") {
    return apiError(400, "INVALID_EVENT", "Add your event details and try again.");
  }

  let body: unknown;
  try {
    body = JSON.parse(eventValue);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return apiError(400, "INVALID_JSON", "The event details are not valid JSON.");
    }

    throw error;
  }

  const payload = parseCreateEventPayload(body);
  if (!payload) {
    return apiError(
      400,
      "INVALID_EVENT",
      "Check the event details and make sure all required fields are valid.",
    );
  }

  const startsAt = parseYolaDateTime(payload.startDate, payload.startTime);
  const endsAt =
    payload.endDate && payload.endTime
      ? parseYolaDateTime(payload.endDate, payload.endTime)
      : null;
  if (!startsAt || (payload.endDate && !endsAt) || startsAt <= new Date()) {
    return apiError(
      400,
      "INVALID_EVENT_DATE",
      "Choose a valid event date and a start time in the future.",
    );
  }

  if (endsAt && endsAt <= startsAt) {
    return apiError(
      400,
      "INVALID_EVENT_DATE",
      "The event end time must be after its start time.",
    );
  }

  const posterValue = formData.get("poster");
  if (posterValue !== null && !(posterValue instanceof File)) {
    return apiError(400, "INVALID_POSTER", "Choose a valid event image.");
  }
  const posterFile = posterValue instanceof File ? posterValue : null;
  const posterError = posterFile ? await validatePosterFile(posterFile) : null;
  if (posterError) {
    return apiError(400, "INVALID_POSTER", posterError);
  }

  const removePosterValue = formData.get("removePoster");
  if (
    removePosterValue !== null &&
    removePosterValue !== "true" &&
    removePosterValue !== "false"
  ) {
    return apiError(400, "INVALID_POSTER", "The image removal request is invalid.");
  }
  const removePoster = removePosterValue === "true";
  if (removePoster && posterFile) {
    return apiError(
      400,
      "INVALID_POSTER",
      "Choose a new image or remove the current image, not both.",
    );
  }

  const database = getTransactionalDatabase();
  const [existingEvent] = await database
    .select({
      id: events.id,
      slug: events.slug,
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
        eq(organizerMembers.userId, user.id),
        inArray(organizerMembers.role, ["owner", "admin"]),
      ),
    )
    .limit(1);

  if (!existingEvent) {
    return apiError(
      404,
      "EVENT_NOT_FOUND",
      "This event draft was not found or you do not have permission to edit it.",
    );
  }

  if (!existingEvent.slug.endsWith(payload.draftId)) {
    return apiError(400, "INVALID_EVENT", "This event draft identifier is invalid.");
  }

  let uploadedPoster: { key: string; url: string } | null = null;
  if (posterFile) {
    try {
      uploadedPoster = await uploadEventPoster(
        user.id,
        payload.draftId,
        posterFile.type,
        new Uint8Array(await posterFile.arrayBuffer()),
      );
    } catch {
      return apiError(
        502,
        "POSTER_UPLOAD_FAILED",
        "We could not upload your event image. Your current draft was not changed.",
      );
    }
  }

  const posterImageKey = uploadedPoster?.key ??
    (removePoster ? null : existingEvent.posterImageKey);
  try {
    await database.transaction(async (transaction) => {
      await transaction
        .update(events)
        .set({
          title: payload.title,
          summary: payload.aboutEvent.slice(0, 280),
          description: payload.aboutEvent,
          category: payload.category,
          startsAt,
          endsAt,
          contactEmail: payload.contactEmail,
          contactPhone: payload.contactPhone,
          venueName: payload.venueName,
          venueArea: payload.venueArea,
          posterImageKey,
          posterEyebrow: payload.category,
          posterTitle: getPosterTitle(payload.title),
          status: "draft",
          reviewNote: null,
          updatedAt: new Date(),
        })
        .where(eq(events.id, eventId));

      await transaction.delete(ticketTypes).where(eq(ticketTypes.eventId, eventId));
      await transaction.insert(ticketTypes).values(
        payload.ticketTypes.map((ticket) => ({
          eventId,
          name: ticket.name,
          priceNgn: ticket.priceNgn,
          quantity: ticket.quantity,
          salesStartAt: ticket.salesStartAt,
          salesEndAt: ticket.salesEndAt,
          minPerOrder: ticket.minPerOrder,
          maxPerOrder: ticket.maxPerOrder,
        })),
      );
    });
  } catch {
    if (uploadedPoster) {
      try {
        await deleteEventPoster(uploadedPoster.key);
      } catch {
        return apiError(
          500,
          "EVENT_UPDATE_FAILED",
          "The draft could not be updated and its uploaded image could not be cleaned up. Please contact support before retrying.",
        );
      }
    }

    return apiError(
      500,
      "EVENT_UPDATE_FAILED",
      "We could not update your event draft. Your previous draft is unchanged.",
    );
  }

  if (
    existingEvent.posterImageKey &&
    (uploadedPoster || removePoster)
  ) {
    try {
      await deleteEventPoster(existingEvent.posterImageKey);
    } catch {
      return apiError(
        500,
        "POSTER_CLEANUP_FAILED",
        "Your event details were updated, but the previous image could not be removed. Contact support before retrying.",
      );
    }
  }

  return Response.json({
    data: {
      id: existingEvent.id,
      slug: existingEvent.slug,
      status: "draft",
      posterImageUrl: posterImageKey ? getEventPosterUrl(posterImageKey) : null,
    },
    meta: { version: "v1" },
  });
}

function parseCreateEventPayload(value: unknown): CreateEventPayload | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;
  const contactPhone = normalizeNigerianPhoneNumber(record.contactPhone);
  if (
    typeof record.draftId !== "string" ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(record.draftId) ||
    !isText(record.title, 2, 180) ||
    !isText(record.aboutEvent, 10, 5000) ||
    typeof record.category !== "string" ||
    !isEventCategory(record.category) ||
    !isEmail(record.contactEmail) ||
    !contactPhone ||
    typeof record.startDate !== "string" ||
    typeof record.startTime !== "string" ||
    typeof record.endDate !== "string" ||
    typeof record.endTime !== "string" ||
    !isText(record.venueName, 2, 180) ||
    !isText(record.venueArea, 2, 120) ||
    !Array.isArray(record.ticketTypes) ||
    record.ticketTypes.length === 0
  ) {
    return null;
  }

  const hasEndDate = Boolean(record.endDate);
  const hasEndTime = Boolean(record.endTime);
  if (hasEndDate !== hasEndTime) {
    return null;
  }

  const parsedTickets: CreateEventTicketPayload[] = [];
  const ticketNames = new Set<string>();
  for (const value of record.ticketTypes) {
    const ticket = parseCreateEventTicket(value);
    if (!ticket || ticketNames.has(ticket.name.toLowerCase())) {
      return null;
    }

    ticketNames.add(ticket.name.toLowerCase());
    parsedTickets.push(ticket);
  }

  return {
    draftId: record.draftId,
    title: record.title.trim(),
    aboutEvent: record.aboutEvent.trim(),
    category: record.category,
    contactEmail: record.contactEmail.trim(),
    contactPhone,
    startDate: record.startDate,
    startTime: record.startTime,
    endDate: record.endDate,
    endTime: record.endTime,
    venueName: record.venueName.trim(),
    venueArea: record.venueArea.trim(),
    ticketTypes: parsedTickets,
  };
}

function parseCreateEventTicket(value: unknown): CreateEventTicketPayload | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const ticket = value as Record<string, unknown>;
  if (
    !isText(ticket.name, 2, 120) ||
    typeof ticket.priceNgn !== "number" ||
    !Number.isSafeInteger(ticket.priceNgn) ||
    ticket.priceNgn < 0 ||
    ticket.priceNgn > 2_147_483_647 ||
    typeof ticket.quantity !== "number" ||
    !Number.isSafeInteger(ticket.quantity) ||
    ticket.quantity < 1 ||
    ticket.quantity > 2_147_483_647 ||
    typeof ticket.minPerOrder !== "number" ||
    !Number.isSafeInteger(ticket.minPerOrder) ||
    ticket.minPerOrder < 1 ||
    ticket.minPerOrder > 2_147_483_647 ||
    typeof ticket.maxPerOrder !== "number" ||
    !Number.isSafeInteger(ticket.maxPerOrder) ||
    ticket.maxPerOrder < ticket.minPerOrder ||
    ticket.maxPerOrder > 2_147_483_647 ||
    (ticket.salesStartDate !== null &&
      typeof ticket.salesStartDate !== "string") ||
    (ticket.salesEndDate !== null && typeof ticket.salesEndDate !== "string")
  ) {
    return null;
  }

  const salesStartAt =
    ticket.salesStartDate === null
      ? null
      : parseYolaDateTime(ticket.salesStartDate as string, "00:00");
  const salesEndAt =
    ticket.salesEndDate === null
      ? null
      : parseYolaDateTime(ticket.salesEndDate as string, "23:59");
  if (
    (ticket.salesStartDate !== null && !salesStartAt) ||
    (ticket.salesEndDate !== null && !salesEndAt) ||
    (salesStartAt && salesEndAt && salesEndAt <= salesStartAt)
  ) {
    return null;
  }

  return {
    name: ticket.name.trim(),
    priceNgn: ticket.priceNgn,
    quantity: ticket.quantity,
    salesStartAt,
    salesEndAt,
    minPerOrder: ticket.minPerOrder,
    maxPerOrder: ticket.maxPerOrder,
  };
}

function isEmail(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
  );
}

async function hasSupportedImageSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (file.type === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }

  if (file.type === "image/jpeg") {
    return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }

  return (
    file.type === "image/webp" &&
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  );
}

async function validatePosterFile(file: File) {
  if (
    file.size === 0 ||
    file.size > MAX_POSTER_SIZE ||
    !allowedPosterTypes.includes(file.type)
  ) {
    return "Choose a JPG, PNG, or WebP image smaller than 4 MB.";
  }

  if (!(await hasSupportedImageSignature(file))) {
    return "The selected file is not a supported image.";
  }

  return null;
}

function isText(
  value: unknown,
  minLength: number,
  maxLength: number,
): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= minLength &&
    value.trim().length <= maxLength
  );
}

function isEventCategory(value: string): value is EventCategory {
  return (EVENT_CATEGORIES as readonly string[]).includes(value);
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

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getPosterTitle(title: string) {
  const words = title.split(/\s+/);
  if (words.length < 2) {
    return [title];
  }

  const middle = Math.ceil(words.length / 2);
  return [words.slice(0, middle).join(" "), words.slice(middle).join(" ")];
}

function apiError(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message }, meta: { version: "v1" } },
    { status },
  );
}
