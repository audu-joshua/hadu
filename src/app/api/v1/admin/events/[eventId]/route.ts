import { and, eq } from "drizzle-orm";
import {
  getRequestUser,
  isPlatformAdmin,
} from "@/server/auth/authorization";
import {
  attemptEmailNotification,
  notifyOrganizerOfEventReview,
} from "@/server/email/notifications";
import { getTransactionalDatabase } from "@/server/db";
import { adminAuditLogs, events } from "@/server/db/schema";

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

const decisions = {
  approve: { status: "published", action: "event.approved" },
  request_changes: {
    status: "changes_requested",
    action: "event.changes_requested",
  },
  reject: { status: "rejected", action: "event.rejected" },
} as const;

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "This request origin is not allowed.");
  }

  const user = await getRequestUser(request);
  if (!user) {
    return apiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (!(await isPlatformAdmin(user.id))) {
    return apiError(403, "ADMIN_ACCESS_REQUIRED", "Platform admin access is required.");
  }

  const { eventId } = await params;
  if (!isUuid(eventId)) {
    return apiError(400, "INVALID_EVENT_ID", "The event identifier is invalid.");
  }

  const body = await readBody(request);
  if (!body) {
    return apiError(400, "INVALID_REVIEW", "Provide a valid review decision.");
  }
  if (
    body.decision !== "approve" &&
    body.decision !== "request_changes" &&
    body.decision !== "reject"
  ) {
    return apiError(400, "INVALID_REVIEW", "Choose a valid review decision.");
  }
  const decision = decisions[body.decision];
  if (decision.status !== "published" && !body.note) {
    return apiError(
      400,
      "REVIEW_NOTE_REQUIRED",
      "Add a note when requesting changes or rejecting an event.",
    );
  }

  const database = getTransactionalDatabase();
  const updatedEvent = await database.transaction(async (transaction) => {
    const [event] = await transaction
      .update(events)
      .set({
        status: decision.status,
        reviewNote: body.note || null,
        updatedAt: new Date(),
      })
      .where(and(eq(events.id, eventId), eq(events.status, "pending_review")))
      .returning({
        id: events.id,
        slug: events.slug,
        title: events.title,
        contactEmail: events.contactEmail,
      });

    if (!event) {
      return null;
    }

    await transaction.insert(adminAuditLogs).values({
      adminUserId: user.id,
      action: decision.action,
      targetType: "event",
      targetId: event.id,
      note: body.note || null,
    });

    return event;
  });

  if (!updatedEvent) {
    return apiError(
      409,
      "EVENT_NOT_IN_REVIEW",
      "This event is no longer awaiting review.",
    );
  }

  const contactEmail = updatedEvent.contactEmail;
  if (contactEmail) {
    await attemptEmailNotification("event-review-organizer-update", () =>
      notifyOrganizerOfEventReview({
        decision: decision.status,
        email: contactEmail,
        eventId: updatedEvent.id,
        eventSlug: updatedEvent.slug,
        note: body.note || null,
        title: updatedEvent.title,
      }),
    );
  }

  return Response.json({
    data: { id: updatedEvent.id, status: decision.status },
    meta: { version: "v1" },
  });
}

async function readBody(request: Request) {
  try {
    const body: unknown = await request.json();
    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      !("decision" in body) ||
      typeof body.decision !== "string" ||
      !("note" in body) ||
      typeof body.note !== "string" ||
      body.note.trim().length > 1000
    ) {
      return null;
    }

    return { decision: body.decision, note: body.note.trim() };
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) {
      return null;
    }
    throw error;
  }
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);
}

function isSameOriginRequest(request: Request) {
  const origin = request.headers.get("origin");
  return origin === null
    ? request.headers.has("authorization")
    : origin === new URL(request.url).origin;
}

function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message }, meta: { version: "v1" } }, {
    status,
  });
}
