import { and, eq } from "drizzle-orm";
import { getCurrentUser, getOrganizerMembership } from "@/server/auth/authorization";
import { getTransactionalDatabase } from "@/server/db";
import {
  organizerAuditLogs,
  organizerPayoutOtpChallenges,
  organizers,
} from "@/server/db/schema";
import {
  hashPayoutOtp,
  hashPayoutTarget,
  matchesPayoutHash,
} from "@/server/payments/payout-otp";
import {
  getNigerianPaystackBanks,
  resolvePaystackBankAccount,
  upsertPaystackSubaccount,
} from "@/server/payments/paystack-payout";
import { PaymentError } from "@/server/payments/paystack";
import { getPaystackMode } from "@/server/payments/paystack-mode";

type RouteContext = {
  params: Promise<{ organizerId: string }>;
};

const ORGANIZER_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_OTP_ATTEMPTS = 5;

export async function PATCH(request: Request, { params }: RouteContext) {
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
    typeof body.challengeId !== "string" ||
    !UUID_PATTERN.test(body.challengeId) ||
    typeof body.code !== "string" ||
    !/^\d{6}$/.test(body.code) ||
    typeof body.bankCode !== "string" ||
    typeof body.accountNumber !== "string"
  ) {
    return apiError(400, "INVALID_PAYOUT_VERIFICATION", "Enter the six-digit code and account details.");
  }
  const bankCode = body.bankCode.trim();
  const challengeId = body.challengeId;
  const code = body.code;
  const accountNumber = body.accountNumber.replace(/\s/g, "");
  if (!/^\d{10}$/.test(accountNumber)) {
    return apiError(400, "INVALID_ACCOUNT_NUMBER", "Enter a valid 10-digit Nigerian account number.");
  }

  const database = getTransactionalDatabase();
  const verification = await database.transaction(async (transaction) => {
    const [challenge] = await transaction
      .select()
      .from(organizerPayoutOtpChallenges)
      .where(
        and(
          eq(organizerPayoutOtpChallenges.id, challengeId),
          eq(organizerPayoutOtpChallenges.organizerId, organizerId),
          eq(organizerPayoutOtpChallenges.userId, user.id),
        ),
      )
      .for("update")
      .limit(1);

    if (!challenge || challenge.consumedAt) {
      return "expired" as const;
    }

    const now = new Date();
    if (challenge.expiresAt <= now) {
      await transaction
        .update(organizerPayoutOtpChallenges)
        .set({ consumedAt: now })
        .where(eq(organizerPayoutOtpChallenges.id, challenge.id));
      return "expired" as const;
    }
    if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
      await transaction
        .update(organizerPayoutOtpChallenges)
        .set({ consumedAt: now })
        .where(eq(organizerPayoutOtpChallenges.id, challenge.id));
      return "locked" as const;
    }

    const codeMatches = matchesPayoutHash(
      challenge.codeHash,
      hashPayoutOtp(challenge.id, user.id, code),
    );
    const targetMatches = matchesPayoutHash(
      challenge.payoutTargetHash,
      hashPayoutTarget({
        organizerId,
        userId: user.id,
        bankCode,
        accountNumber,
      }),
    );
    if (!codeMatches || !targetMatches) {
      const attempts = challenge.attempts + 1;
      await transaction
        .update(organizerPayoutOtpChallenges)
        .set({
          attempts,
          ...(attempts >= MAX_OTP_ATTEMPTS ? { consumedAt: now } : {}),
        })
        .where(eq(organizerPayoutOtpChallenges.id, challenge.id));
      return targetMatches ? "invalid-code" as const : "account-mismatch" as const;
    }

    await transaction
      .update(organizerPayoutOtpChallenges)
      .set({ consumedAt: now })
      .where(eq(organizerPayoutOtpChallenges.id, challenge.id));
    return "verified" as const;
  });

  if (verification !== "verified") {
    if (verification === "invalid-code") {
      return apiError(400, "INVALID_PAYOUT_CODE", "That code is not correct.");
    }
    if (verification === "account-mismatch") {
      return apiError(400, "PAYOUT_ACCOUNT_MISMATCH", "The account details changed. Request a new code for this account.");
    }
    if (verification === "locked") {
      return apiError(429, "PAYOUT_CODE_ATTEMPTS_EXCEEDED", "Too many incorrect codes. Request a new code.");
    }
    return apiError(400, "PAYOUT_CODE_EXPIRED", "That code has expired or was already used. Request a new code.");
  }

  try {
    const paystackMode = getPaystackMode(process.env.VERCEL_ENV);
    const banks = await getNigerianPaystackBanks();
    const bank = banks.find((candidate) => candidate.code === bankCode);
    if (!bank) {
      return apiError(400, "INVALID_BANK", "Choose a bank from the list.");
    }
    const { accountName } = await resolvePaystackBankAccount(accountNumber, bankCode);

    const [organizer] = await database
      .select({
        displayName: organizers.displayName,
        contactPhone: organizers.contactPhone,
        subaccountCode: organizers.paystackSubaccountCode,
        subaccountMode: organizers.paystackSubaccountMode,
      })
      .from(organizers)
      .where(eq(organizers.id, organizerId))
      .limit(1);
    if (!organizer) {
      return apiError(404, "ORGANIZER_NOT_FOUND", "This organizer profile was not found.");
    }

    const subaccountCode = await upsertPaystackSubaccount({
      existingCode:
        organizer.subaccountMode === paystackMode
          ? organizer.subaccountCode
          : null,
      organizerName: organizer.displayName,
      accountNumber,
      bankCode,
      contactEmail: user.email,
      contactName: user.name?.trim() || organizer.displayName,
      contactPhone: organizer.contactPhone,
    });

    await database.transaction(async (transaction) => {
      const [updated] = await transaction
        .update(organizers)
        .set({
          payoutBankName: bank.name,
          payoutBankCode: bank.code,
          payoutAccountName: accountName,
          payoutAccountNumber: accountNumber,
          paystackSubaccountCode: subaccountCode,
          paystackSubaccountMode: paystackMode,
          updatedAt: new Date(),
        })
        .where(eq(organizers.id, organizerId))
        .returning({ id: organizers.id });

      if (!updated) {
        throw new Error("The organizer profile disappeared during payout update.");
      }

      await transaction.insert(organizerAuditLogs).values({
        organizerId,
        userId: user.id,
        action: "organizer.payout_account_updated",
        note: `${bank.name} account ending in ${accountNumber.slice(-4)}`,
      });
    });

    return Response.json({
      data: {
        organizerId,
        bankName: bank.name,
        accountName,
        accountLastFour: accountNumber.slice(-4),
        payoutReady: true,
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
