import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

export function hashPayoutOtp(
  challengeId: string,
  userId: string,
  code: string,
) {
  return createHmac("sha256", getOtpSecret())
    .update(`payout-otp\0${challengeId}\0${userId}\0${code}`)
    .digest("hex");
}

export function hashPayoutTarget(input: {
  organizerId: string;
  userId: string;
  bankCode: string;
  accountNumber: string;
}) {
  return createHmac("sha256", getOtpSecret())
    .update(
      `payout-target\0${input.organizerId}\0${input.userId}\0${input.bankCode}\0${input.accountNumber}`,
    )
    .digest("hex");
}

export function matchesPayoutHash(leftHash: string, rightHash: string) {
  if (!/^[\da-f]{64}$/i.test(leftHash) || !/^[\da-f]{64}$/i.test(rightHash)) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(leftHash, "hex"),
    Buffer.from(rightHash, "hex"),
  );
}

function getOtpSecret() {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET;
  if (!secret) {
    throw new Error("NEON_AUTH_COOKIE_SECRET is required to verify payout changes.");
  }
  return secret;
}
