import type { EventCategory } from "./types";

export const EVENT_DRAFT_STORAGE_PREFIX = "hadu:event-draft:";

export type CreateEventTicketDraft = {
  name: string;
  priceNgn: number;
  quantity: number;
  salesStartDate: string | null;
  salesEndDate: string | null;
  minPerOrder: number;
  maxPerOrder: number;
};

export function isCreateEventTicketDraft(
  value: unknown,
): value is CreateEventTicketDraft {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const ticket = value as Record<string, unknown>;
  return (
    typeof ticket.name === "string" &&
    ticket.name.trim().length >= 2 &&
    ticket.name.trim().length <= 120 &&
    typeof ticket.priceNgn === "number" &&
    Number.isSafeInteger(ticket.priceNgn) &&
    ticket.priceNgn >= 0 &&
    ticket.priceNgn <= 2_147_483_647 &&
    typeof ticket.quantity === "number" &&
    Number.isSafeInteger(ticket.quantity) &&
    ticket.quantity >= 1 &&
    ticket.quantity <= 2_147_483_647 &&
    (ticket.salesStartDate === null ||
      (typeof ticket.salesStartDate === "string" &&
        isValidDateKey(ticket.salesStartDate))) &&
    (ticket.salesEndDate === null ||
      (typeof ticket.salesEndDate === "string" &&
        isValidDateKey(ticket.salesEndDate))) &&
    typeof ticket.minPerOrder === "number" &&
    Number.isSafeInteger(ticket.minPerOrder) &&
    ticket.minPerOrder >= 1 &&
    ticket.minPerOrder <= 2_147_483_647 &&
    typeof ticket.maxPerOrder === "number" &&
    Number.isSafeInteger(ticket.maxPerOrder) &&
    ticket.maxPerOrder >= ticket.minPerOrder &&
    ticket.maxPerOrder <= 2_147_483_647 &&
    (ticket.salesStartDate === null ||
      ticket.salesEndDate === null ||
      ticket.salesEndDate >= ticket.salesStartDate)
  );
}

export type CreateEventDraft = {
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
  ticketTypes?: CreateEventTicketDraft[];
  submittedForReview?: boolean;
  savedEvent?: {
    id: string;
    slug: string;
    status: "draft" | "changes_requested";
    posterImageUrl: string | null;
  };
};

export function getCreateEventDraftContactEmail(value: unknown) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }

  const contactEmail = (value as Record<string, unknown>).contactEmail;
  if (typeof contactEmail !== "string") {
    return null;
  }

  const email = contactEmail.trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}
