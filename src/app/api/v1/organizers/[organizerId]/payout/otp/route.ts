import { randomInt, randomUUID } from "node:crypto";
import { and, count, eq, gte, lt } from "drizzle-orm";
import { getCurrentUser, getOrganizerMembership } from "@/server/auth/authorization";
import { sendOrganizerPayoutOtpEmail } from "@/server/email/notifications";
import { getTransactionalDatabase } from "@/server/db";
import { organizerPayoutOtpChallenges } from "@/server/db/schema";
import {
  hashPayoutOtp,
  hashPayoutTarget,
} from "@/server/payments/payout-otp";
import {
  getNigerianPaystackBanks,
  resolvePaystackBankAccount,
} from "@/server/payments/paystack-payout";
import { PaymentError } from "@/server/payments/paystack";

type RouteContext = {
  params: Promise<{ organizerId: string }>;
};

const ORGANIZER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OTP_LIFETIME_MS = 10 * 60_000;
const OTP_ISSUE_WINDOW_MS = 15 * 60_000;
const MAX_OTP_ISSUES_PER_WINDOW = 3;

export async function POST(request: Request, { params }: RouteContext) {
  if (!isSameOriginRequest(request)) {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "This request origin is not allowed.");
  }

  const user = await getCurrentUser();
  if (!user) {
    return apiError(401, "UNAUTHENTICATED", "Sign in to continue.");
  }
  if (!user.emailVerified) {
    return apiError(403, "EMAIL_NOT_VERIFIED", "Verify your account email before changing payout details.");
  }

  const { organizerId } = await params;
  if (!ORGANIZER_ID_PATTERN.test(organizerId)) {
    return apiError(400, "INVALID_ORGANIZER_ID", "The organizer ID must be a UUID.");
  }
  const membership = await getOrganizerMembership(user.id, organizerId);
  if (!membership || !["owner", "admin"].includes(membership.role)) {
    return apiError(403, "ORGANIZER_ACCESS_DENIED", "Only an organizer owner or admin can update payout details.");
  }

  const body = await readBody(request);
  if (
    !body ||
    typeof body.bankCode !== "string" ||
    typeof body.accountNumber !== "string"
  ) {
    return apiError(400, "INVALID_PAYOUT_ACCOUNT", "Choose a bank and enter a 10-digit account number.");
  }
  const bankCode = body.bankCode.trim();
  const accountNumber = body.accountNumber.replace(/\s/g, "");
  if (!/^\d{10}$/.test(accountNumber)) {
    return apiError(400, "INVALID_ACCOUNT_NUMBER", "Enter a valid 10-digit Nigerian account number.");
  }

  try {
    const banks = await getNigerianPaystackBanks();
    const bank = banks.find((candidate) => candidate.code === bankCode);
    if (!bank) {
      return apiError(400, "INVALID_BANK", "Choose a bank from the list.");
    }

    const { accountName } = await resolvePaystackBankAccount(accountNumber, bankCode);
    const challengeId = randomUUID();
    const code = String(randomInt(100_000, 1_000_000));
    const now = new Date();
    const database = getTransactionalDatabase();

    const issueResult = await database.transaction(async (transaction) => {
      await transaction
        .delete(organizerPayoutOtpChallenges)
        .where(
          and(
            eq(organizerPayoutOtpChallenges.organizerId, organizerId),
            eq(organizerPayoutOtpChallenges.userId, user.id),
            lt(
              organizerPayoutOtpChallenges.createdAt,
              new Date(now.getTime() - 24 * 60 * 60_000),
            ),
          ),
        );

      const [recentIssues] = await transaction
        .select({ total: count() })
        .from(organizerPayoutOtpChallenges)
        .where(
          and(
            eq(organizerPayoutOtpChallenges.organizerId, organizerId),
            eq(organizerPayoutOtpChallenges.userId, user.id),
            gte(
              organizerPayoutOtpChallenges.createdAt,
              new Date(now.getTime() - OTP_ISSUE_WINDOW_MS),
            ),
          ),
        );
      if (recentIssues.total >= MAX_OTP_ISSUES_PER_WINDOW) {
        return false;
      }

      await transaction
        .update(organizerPayoutOtpChallenges)
        .set({ consumedAt: now })
        .where(
          and(
            eq(organizerPayoutOtpChallenges.organizerId, organizerId),
            eq(organizerPayoutOtpChallenges.userId, user.id),
          ),
        );

      await transaction.insert(organizerPayoutOtpChallenges).values({
        id: challengeId,
        organizerId,
        userId: user.id,
        codeHash: hashPayoutOtp(challengeId, user.id, code),
        payoutTargetHash: hashPayoutTarget({
          organizerId,
          userId: user.id,
          bankCode,
          accountNumber,
        }),
        expiresAt: new Date(now.getTime() + OTP_LIFETIME_MS),
      });

      return true;
    });

    if (!issueResult) {
      return apiError(
        429,
        "PAYOUT_OTP_RATE_LIMITED",
        "Too many verification codes were requested. Try again in 15 minutes.",
      );
    }

    try {
      await sendOrganizerPayoutOtpEmail({
        email: user.email,
        name: user.name ?? "",
        organizerName: membership.organizerName,
        bankName: bank.name,
        accountLastFour: accountNumber.slice(-4),
        code,
        challengeId,
      });
    } catch (error) {
      console.error("Could not deliver organizer payout verification email.", {
        organizerId,
        error: error instanceof Error ? error.message : String(error),
      });
      return apiError(
        502,
        "PAYOUT_OTP_DELIVERY_FAILED",
        "We could not send the verification email. Please try again.",
      );
    }

    return Response.json({
      data: {
        challengeId,
        accountName,
        bankName: bank.name,
        accountLastFour: accountNumber.slice(-4),
        expiresAt: new Date(now.getTime() + OTP_LIFETIME_MS).toISOString(),
      },
      meta: { version: "v1" },
    });
  } catch (error) {
    if (error instanceof PaymentError) {
      return apiError(error.statusCode, error.code, error.message);
    }
    throw error;
  }
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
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
  return origin !== null && origin === new URL(request.url).origin;
}

function apiError(status: number, code: string, message: string) {
  return Response.json({ error: { code, message }, meta: { version: "v1" } }, {
    status,
  });
}
