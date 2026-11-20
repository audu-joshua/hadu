import { getRequestUser } from "@/server/auth/authorization";
import { getTeamSession } from "@/server/auth/team-session";
import { checkInOrganizerTicket } from "@/server/events/organizer-ticketing";

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "This request origin is not allowed.");
  }

  const user = await getRequestUser(request);
  const teamSession = await getTeamSession();
  if (!user && !teamSession) {
    return apiError(401, "UNAUTHORIZED", "Sign in to check in tickets.");
  }

  const { eventId } = await params;
  if (!isUuid(eventId)) {
    return apiError(400, "INVALID_EVENT_ID", "The event identifier is invalid.");
  }

  const body = await readBody(request);
  if (!body || typeof body.qrToken !== "string") {
    return apiError(400, "INVALID_QR_TOKEN", "Provide a valid ticket QR code.");
  }

  const qrToken = body.qrToken.trim();
  if (qrToken.length < 20 || qrToken.length > 512) {
    return apiError(400, "INVALID_QR_TOKEN", "Provide a valid ticket QR code.");
  }

  const teamSessionForEvent =
    teamSession?.eventId === eventId ? teamSession : null;
  if (!user && teamSession && !teamSessionForEvent) {
    return apiError(403, "TEAM_EVENT_MISMATCH", "This team link is for a different event.");
  }

  const result = await checkInOrganizerTicket({
    userId: teamSessionForEvent ? undefined : user?.id,
    teamMemberId: teamSessionForEvent?.memberId,
    eventId,
    qrToken,
  });

  if (result.status === "event_unavailable") {
    return apiError(404, "EVENT_NOT_AVAILABLE", "This event is unavailable.");
  }
  if (result.status === "invalid_ticket") {
    return apiError(404, "TICKET_NOT_FOUND", "This QR code is not valid.");
  }
  if (result.status === "wrong_event") {
    return apiError(
      409,
      "TICKET_WRONG_EVENT",
      "This ticket belongs to a different event.",
    );
  }

  return Response.json({
    data: result,
    meta: { version: "v1" },
  });
}

async function readBody(request: Request) {
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > 8_192) {
    return null;
  }

  try {
    const body: unknown = await request.json();
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return null;
    }
    return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return null;
    }
    throw error;
  }
}

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  return origin === null
    ? request.headers.has("authorization")
    : origin === new URL(request.url).origin;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function apiError(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message }, meta: { version: "v1" } },
    { status },
  );
}
