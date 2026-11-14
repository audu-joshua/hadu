import {
  EVENT_CATEGORIES,
  type EventCategory,
} from "@/features/events/types";
import { createEvent } from "@/server/events/create-handler";
import { getPublishedEvents } from "@/server/events/service";

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 50;

export async function POST(request: Request) {
  return createEvent(request);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() ?? "";
  const categoryParam = searchParams.get("category");
  const date = searchParams.get("date") ?? undefined;
  const page = parsePositiveInteger(searchParams.get("page"), 1);
  const pageSize = parsePositiveInteger(
    searchParams.get("pageSize"),
    DEFAULT_PAGE_SIZE,
  );

  if (search.length > 120) {
    return apiError(400, "INVALID_SEARCH", "Search must be 120 characters or fewer.");
  }

  if (categoryParam && !isEventCategory(categoryParam)) {
    return apiError(400, "INVALID_CATEGORY", "The requested event category is not supported.");
  }

  if (date && !isDateKey(date)) {
    return apiError(400, "INVALID_DATE", "Date must use the YYYY-MM-DD format.");
  }

  if (page === null) {
    return apiError(400, "INVALID_PAGE", "Page must be a positive whole number.");
  }

  if (pageSize === null || pageSize > MAX_PAGE_SIZE) {
    return apiError(
      400,
      "INVALID_PAGE_SIZE",
      `Page size must be between 1 and ${MAX_PAGE_SIZE}.`,
    );
  }

  const result = await getPublishedEvents({
    search,
    category: categoryParam as EventCategory | undefined,
    date,
    page,
    pageSize,
  });

  return Response.json({
    data: result.data,
    pagination: result.pagination,
    meta: { dataMode: "demo", version: "v1" },
  });
}

function parsePositiveInteger(value: string | null, fallback: number): number | null {
  if (value === null) {
    return fallback;
  }

  if (!/^[1-9]\d*$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function isEventCategory(value: string): value is EventCategory {
  return EVENT_CATEGORIES.includes(value as EventCategory);
}

function isDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T12:00:00+01:00`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(parsed) ===
      value
  );
}

function apiError(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message }, meta: { dataMode: "demo", version: "v1" } },
    { status },
  );
}
