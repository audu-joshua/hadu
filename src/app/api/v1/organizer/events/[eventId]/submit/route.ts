import { and, eq, inArray } from "drizzle-orm";
import { getRequestUser } from "@/server/auth/authorization";
import { getDatabase, getTransactionalDatabase } from "@/server/db";
import {
  attemptEmailNotification,
  notifyAdminOfEventSubmission,
  notifyOrganizerOfEventSubmission,
} from "@/server/email/notifications";
import { events, organizerMembers, organizers } from "@/server/db/schema";

type RouteContext = {
  params: Promise<{ eventId: string }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "This request origin is not allowed.");
  }

  const user = await getRequestUser(request);
  if (!user) {
    return apiError(401, "UNAUTHORIZED", "Sign in to submit this event.");
  }

  const { eventId } = await params;
  if (!isUuid(eventId)) {
    return apiError(400, "INVALID_EVENT_ID", "The event identifier is invalid.");
  }

  const database = getDatabase();
  const [ownedEvent] = await database
    .select({
      id: events.id,
      organizerId: events.organizerId,
      title: events.title,
      contactEmail: events.contactEmail,
      organizerName: organizers.displayName,
    })
    .from(events)
    .innerJoin(organizers, eq(organizers.id, events.organizerId))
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

  if (!ownedEvent) {
    return apiError(
      404,
      "EVENT_NOT_SUBMITTABLE",
      "This event is unavailable or is not ready to be submitted.",
    );
  }

  const transactionalDatabase = getTransactionalDatabase();
  const submittedEvent = await transactionalDatabase.transaction(async (transaction) => {
    const [event] = await transaction
      .update(events)
      .set({
        status: "pending_review",
        reviewNote: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(events.id, ownedEvent.id),
          inArray(events.status, ["draft", "changes_requested"]),
        ),
      )
      .returning({ id: events.id });

    if (!event) {
      return null;
    }

    await transaction
      .update(organizers)
      .set({
        status: "pending_review",
        reviewNote: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(organizers.id, ownedEvent.organizerId),
          inArray(organizers.status, [
            "unverified",
            "changes_requested",
            "rejected",
          ]),
        ),
      );

    return event;
  });

  if (!submittedEvent) {
    return apiError(
      409,
      "EVENT_REVIEW_CONFLICT",
      "This event has already changed. Refresh the page and try again.",
    );
  }

  const origin = new URL(request.url).origin;
  const emailNotifications = [
    attemptEmailNotification("new-event-submission-admin-alert", () =>
      notifyAdminOfEventSubmission({
        eventId: submittedEvent.id,
        organizerName: ownedEvent.organizerName,
        origin,
        title: ownedEvent.title,
      }),
    ),
  ];
  const organizerEmail = ownedEvent.contactEmail;
  if (organizerEmail) {
    emailNotifications.push(
      attemptEmailNotification("event-submission-organizer-update", () =>
        notifyOrganizerOfEventSubmission({
          email: organizerEmail,
          eventId: submittedEvent.id,
          title: ownedEvent.title,
        }),
      ),
    );
  }
  await Promise.all(emailNotifications);

  return Response.json({
    data: { id: submittedEvent.id, status: "pending_review" },
    meta: { version: "v1" },
  });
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
