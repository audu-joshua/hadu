import { eq } from "drizzle-orm";
import {
  getRequestUser,
  isPlatformAdmin,
} from "@/server/auth/authorization";
import { getTransactionalDatabase } from "@/server/db";
import { adminAuditLogs, organizers } from "@/server/db/schema";
import { getPaystackMode } from "@/server/payments/paystack-mode";

type RouteContext = {
  params: Promise<{ organizerId: string }>;
};

const ORGANIZER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SUBACCOUNT_CODE_PATTERN = /^ACCT_[A-Za-z0-9_-]{4,75}$/;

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
  if (!ORGANIZER_ID_PATTERN.test(organizerId)) {
    return apiError(400, "INVALID_ORGANIZER_ID", "The organizer ID must be a UUID.");
  }

  const body = await readBody(request);
  if (
    !body ||
    !("subaccountCode" in body) ||
    (body.subaccountCode !== null && typeof body.subaccountCode !== "string")
  ) {
    return apiError(400, "INVALID_SUBACCOUNT", "Provide a valid Paystack subaccount code.");
  }

  const subaccountCode =
    typeof body.subaccountCode === "string" ? body.subaccountCode.trim() : "";
  if (subaccountCode && !SUBACCOUNT_CODE_PATTERN.test(subaccountCode)) {
    return apiError(
      400,
      "INVALID_SUBACCOUNT",
      "Paystack subaccount codes must start with ACCT_ and contain only letters, numbers, underscores, or hyphens.",
    );
  }

  const database = getTransactionalDatabase();
  let updatedOrganizer: { id: string } | null;
  try {
    updatedOrganizer = await database.transaction(async (transaction) => {
      const [organizer] = await transaction
        .update(organizers)
        .set({
          paystackSubaccountCode: subaccountCode || null,
          paystackSubaccountMode: getPaystackMode(process.env.VERCEL_ENV),
          updatedAt: new Date(),
        })
        .where(eq(organizers.id, organizerId))
        .returning({ id: organizers.id });

      if (!organizer) {
        return null;
      }

      await transaction.insert(adminAuditLogs).values({
        adminUserId: user.id,
        action: "organizer.payout_subaccount_updated",
        targetType: "organizer",
        targetId: organizer.id,
        note: subaccountCode
          ? "Paystack subaccount code configured"
          : "Paystack subaccount code removed",
      });

      return organizer;
    });
  } catch (error) {
    if (isSubaccountCodeConflict(error)) {
      return apiError(
        409,
        "SUBACCOUNT_ALREADY_ASSIGNED",
        "This Paystack subaccount code is already assigned to another organizer.",
      );
    }

    throw error;
  }

  if (!updatedOrganizer) {
    return apiError(404, "ORGANIZER_NOT_FOUND", "This organizer profile was not found.");
  }

  return Response.json({
    data: {
      id: updatedOrganizer.id,
      configured: Boolean(subaccountCode),
    },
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

function isSubaccountCodeConflict(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505" &&
    "constraint" in error &&
    error.constraint === "organizers_paystack_subaccount_code_idx"
  );
}
