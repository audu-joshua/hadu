import { and, eq } from "drizzle-orm";
import {
  getRequestUser,
  isPlatformAdmin,
} from "@/server/auth/authorization";
import { getTransactionalDatabase } from "@/server/db";
import {
  attemptEmailNotification,
  getOrganizerEventContacts,
  notifyOrganizerOfVerification,
} from "@/server/email/notifications";
import { adminAuditLogs, organizers } from "@/server/db/schema";

type RouteContext = {
  params: Promise<{ organizerId: string }>;
};

const decisions = {
  verify: { status: "verified", action: "organizer.verified" },
  request_changes: {
    status: "changes_requested",
    action: "organizer.changes_requested",
  },
  reject: { status: "rejected", action: "organizer.rejected" },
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

  const { organizerId } = await params;
  if (!isUuid(organizerId)) {
    return apiError(
      400,
      "INVALID_ORGANIZER_ID",
      "The organizer identifier is invalid.",
    );
  }

  const body = await readBody(request);
  if (!body) {
    return apiError(400, "INVALID_REVIEW", "Provide a valid review decision.");
  }
  if (
    body.decision !== "verify" &&
    body.decision !== "request_changes" &&
    body.decision !== "reject"
  ) {
    return apiError(400, "INVALID_REVIEW", "Choose a valid review decision.");
  }
  const decision = decisions[body.decision];
  if (decision.status !== "verified" && !body.note) {
    return apiError(
      400,
      "REVIEW_NOTE_REQUIRED",
      "Add a note when requesting changes or rejecting an organizer.",
    );
  }

  const database = getTransactionalDatabase();
  const updatedOrganizer = await database.transaction(async (transaction) => {
    const [organizer] = await transaction
      .update(organizers)
      .set({
        status: decision.status,
        reviewNote: body.note || null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(organizers.id, organizerId),
          eq(organizers.status, "pending_review"),
        ),
      )
      .returning({
        id: organizers.id,
        displayName: organizers.displayName,
      });

    if (!organizer) {
      return null;
    }

    await transaction.insert(adminAuditLogs).values({
      adminUserId: user.id,
      action: decision.action,
      targetType: "organizer",
      targetId: organizer.id,
      note: body.note || null,
    });

    return organizer;
  });

  if (!updatedOrganizer) {
    return apiError(
      409,
      "ORGANIZER_NOT_IN_REVIEW",
      "This organizer is no longer awaiting review.",
    );
  }

  const contacts = await getOrganizerEventContacts(updatedOrganizer.id);
  const emails = [
    ...new Set(
      contacts
        .map(({ contactEmail }) => contactEmail?.trim().toLowerCase())
        .filter((email): email is string => Boolean(email)),
    ),
  ];
  await Promise.all(
    emails.map((email) =>
      attemptEmailNotification("organizer-review-update", () =>
        notifyOrganizerOfVerification({
          decision: decision.status,
          email,
          note: body.note || null,
          organizerId: updatedOrganizer.id,
          organizerName: updatedOrganizer.displayName,
        }),
      ),
    ),
  );

  return Response.json({
    data: { id: updatedOrganizer.id, status: decision.status },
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
