import { getRequestUser } from "@/server/auth/authorization";
import { buildAttendeeWorkbook } from "@/server/events/attendee-workbook";
import {
  getOrganizerTicketExportData,
  type TicketListFilter,
} from "@/server/events/organizer-ticketing";

const EVENT_ID_PATTERN =
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

export async function GET(
  request: Request,
  context: RouteContext<"/api/v1/organizer/events/[eventId]/attendees/export">,
) {
  const user = await getRequestUser(request);
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Sign in to export attendees.");
  }

  const { eventId } = await context.params;
  if (!EVENT_ID_PATTERN.test(eventId)) {
    return apiError(400, "INVALID_EVENT_ID", "The event identifier is invalid.");
  }

  const requestUrl = new URL(request.url);
  const filter = parseTicketFilter(requestUrl.searchParams.get("status"));
  const search = (requestUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  const data = await getOrganizerTicketExportData({
    userId: user.id,
    eventId,
    filter,
    search,
  });
  if (!data) {
    return apiError(
      404,
      "EVENT_NOT_AVAILABLE",
      "This event is unavailable for attendee export.",
    );
  }

  const filenameSlug =
    data.event.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "event";
  const file = await buildAttendeeWorkbook(data.event.title, data.tickets);

  return new Response(file, {
    headers: {
      "cache-control": "private, no-store",
      "content-disposition": `attachment; filename="hadu-${filenameSlug}-attendees.xlsx"`,
      "content-type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  });
}

function parseTicketFilter(value: string | null): TicketListFilter {
  return value === "valid" || value === "checked_in" || value === "void"
    ? value
    : "all";
}

function apiError(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message }, meta: { version: "v1" } },
    { status },
  );
}
