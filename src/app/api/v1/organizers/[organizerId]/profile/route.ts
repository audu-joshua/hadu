import { eq } from "drizzle-orm";
import { normalizeNigerianPhoneNumber } from "@/features/events/contact-validation";
import {
  getCurrentUser,
  getOrganizerMembership,
  getRequestUser,
} from "@/server/auth/authorization";
import { getDatabase } from "@/server/db";
import { organizers } from "@/server/db/schema";

type RouteContext = {
  params: Promise<{ organizerId: string }>;
};

const ORGANIZER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function PATCH(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "This request origin is not allowed.");
  }

  const user = request.headers.has("authorization")
    ? await getRequestUser(request)
    : await getCurrentUser();
  if (!user) {
    return apiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }

  const { organizerId } = await params;
  if (!ORGANIZER_ID_PATTERN.test(organizerId)) {
    return apiError(400, "INVALID_ORGANIZER_ID", "The organizer ID must be a UUID.");
  }

  const membership = await getOrganizerMembership(user.id, organizerId);
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    return apiError(
      403,
      "ORGANIZER_ACCESS_DENIED",
      "Only an organizer owner or admin can update this contact phone.",
    );
  }

  const body = await readBody(request);
  if (
    !body ||
    !("contactPhone" in body) ||
    (body.contactPhone !== null && typeof body.contactPhone !== "string")
  ) {
    return apiError(400, "INVALID_PROFILE", "Provide a valid organizer phone number.");
  }

  const rawContactPhone =
    typeof body.contactPhone === "string" ? body.contactPhone.trim() : "";
  const contactPhone = rawContactPhone
    ? normalizeNigerianPhoneNumber(rawContactPhone)
    : null;
  if (rawContactPhone && !contactPhone) {
    return apiError(
      400,
      "INVALID_PHONE",
      "Enter a valid 10-digit Nigerian phone number.",
    );
  }

  const [organizer] = await getDatabase()
    .update(organizers)
    .set({ contactPhone, updatedAt: new Date() })
    .where(eq(organizers.id, organizerId))
    .returning({
      id: organizers.id,
      contactPhone: organizers.contactPhone,
    });

  if (!organizer) {
    return apiError(404, "ORGANIZER_NOT_FOUND", "This organizer profile was not found.");
  }

  return Response.json({
    data: organizer,
    meta: { version: "v1" },
  });
}

async function readBody(request: Request) {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? body as Record<string, unknown>
      : null;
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

function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message }, meta: { version: "v1" } }, {
    status,
  });
}
