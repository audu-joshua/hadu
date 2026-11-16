import { createPublicKey, verify } from "node:crypto";
import {
  sendAuthOtpEmail,
  sendWelcomeEmail,
} from "@/server/email/notifications";

type NeonWebhookUser = {
  email: string;
  name?: string | null;
};

type NeonWebhookPayload = {
  event_id: string;
  event_type: string;
  event_data: Record<string, unknown>;
  user: NeonWebhookUser;
};

type NeonJwk = {
  crv: "Ed25519";
  kid: string;
  kty: "OKP";
  x: string;
};

const publicKeys = new Map<string, ReturnType<typeof createPublicKey>>();

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (rawBody.length > 64_000) {
    return Response.json({ error: "Webhook payload is too large." }, { status: 413 });
  }

  let signatureIsValid: boolean;
  try {
    signatureIsValid = await verifyNeonSignature(rawBody, request.headers);
  } catch (error) {
    console.error("Could not verify Neon Auth webhook signature.", error);
    return Response.json({ error: "Webhook verification is temporarily unavailable." }, {
      status: 503,
    });
  }

  if (!signatureIsValid) {
    return Response.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch (error) {
    if (error instanceof SyntaxError) {
      return Response.json({ error: "Invalid webhook JSON." }, { status: 400 });
    }
    throw error;
  }

  if (!isNeonWebhookPayload(payload)) {
    return Response.json({ error: "Invalid Neon Auth webhook payload." }, {
      status: 400,
    });
  }

  try {
    if (payload.event_type === "send.otp") {
      const { otp_code, otp_type } = payload.event_data;
      if (typeof otp_code !== "string" || typeof otp_type !== "string") {
        return Response.json({ error: "Invalid OTP webhook payload." }, {
          status: 400,
        });
      }

      await sendAuthOtpEmail({
        email: payload.user.email,
        eventId: payload.event_id,
        name: typeof payload.user.name === "string" ? payload.user.name : undefined,
        otpCode: otp_code,
        otpType: otp_type,
      });
    } else if (payload.event_type === "user.created") {
      await sendWelcomeEmail(
        payload.user.email,
        typeof payload.user.name === "string" ? payload.user.name : undefined,
        payload.event_id,
      );
    }
  } catch (error) {
    console.error("Neon Auth email delivery failed.", {
      eventType: payload.event_type,
      error: error instanceof Error ? error.message : String(error),
    });
    return Response.json({ error: "Email delivery failed." }, { status: 503 });
  }

  return Response.json({ received: true });
}

async function verifyNeonSignature(rawBody: string, headers: Headers) {
  const signature = headers.get("x-neon-signature");
  const keyId = headers.get("x-neon-signature-kid");
  const timestamp = headers.get("x-neon-timestamp");
  if (
    !signature ||
    !keyId ||
    !timestamp ||
    !/^\d+$/.test(timestamp)
  ) {
    return false;
  }

  const timestampMs = Number(timestamp);
  if (!Number.isSafeInteger(timestampMs) || Math.abs(Date.now() - timestampMs) > 300_000) {
    return false;
  }

  const [headerPart, emptyPayloadPart, signaturePart, extraPart] = signature.split(".");
  if (!headerPart || emptyPayloadPart !== "" || !signaturePart || extraPart) {
    return false;
  }

  let signatureHeader: unknown;
  try {
    signatureHeader = JSON.parse(
      Buffer.from(headerPart, "base64url").toString("utf8"),
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return false;
    }
    throw error;
  }

  if (
    typeof signatureHeader !== "object" ||
    signatureHeader === null ||
    !("alg" in signatureHeader) ||
    signatureHeader.alg !== "EdDSA" ||
    !("kid" in signatureHeader) ||
    signatureHeader.kid !== keyId
  ) {
    return false;
  }

  const key = await getNeonPublicKey(keyId);
  const payloadBase64 = Buffer.from(rawBody, "utf8").toString("base64url");
  const signedPayload = Buffer.from(
    `${timestamp}.${payloadBase64}`,
    "utf8",
  ).toString("base64url");
  const signingInput = Buffer.from(`${headerPart}.${signedPayload}`, "utf8");

  return verify(
    null,
    signingInput,
    key,
    Buffer.from(signaturePart, "base64url"),
  );
}

async function getNeonPublicKey(keyId: string) {
  const cachedKey = publicKeys.get(keyId);
  if (cachedKey) {
    return cachedKey;
  }

  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  if (!baseUrl) {
    throw new Error("NEON_AUTH_BASE_URL is not configured.");
  }

  const jwksUrl = new URL(baseUrl);
  jwksUrl.pathname = `${jwksUrl.pathname.replace(/\/+$/, "")}/.well-known/jwks.json`;
  const response = await fetch(jwksUrl, {
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(4_000),
  });
  if (!response.ok) {
    throw new Error(`Neon Auth JWKS request failed with status ${response.status}.`);
  }

  const jwks: unknown = await response.json();
  if (
    typeof jwks !== "object" ||
    jwks === null ||
    !("keys" in jwks) ||
    !Array.isArray(jwks.keys)
  ) {
    throw new Error("Neon Auth returned an invalid JWKS document.");
  }

  const jwkValue = jwks.keys.find(
    (candidate) =>
      typeof candidate === "object" &&
      candidate !== null &&
      "kid" in candidate &&
      candidate.kid === keyId,
  );
  if (!isNeonJwk(jwkValue)) {
    throw new Error("The Neon Auth signing key was not found.");
  }

  const key = createPublicKey({
    key: { kty: jwkValue.kty, crv: jwkValue.crv, x: jwkValue.x, ext: true },
    format: "jwk",
  });
  publicKeys.set(keyId, key);
  return key;
}

function isNeonJwk(value: unknown): value is NeonJwk {
  return (
    typeof value === "object" &&
    value !== null &&
    "kty" in value &&
    value.kty === "OKP" &&
    "crv" in value &&
    value.crv === "Ed25519" &&
    "kid" in value &&
    typeof value.kid === "string" &&
    "x" in value &&
    typeof value.x === "string"
  );
}

function isNeonWebhookPayload(value: unknown): value is NeonWebhookPayload {
  return (
    typeof value === "object" &&
    value !== null &&
    "event_id" in value &&
    typeof value.event_id === "string" &&
    "event_type" in value &&
    typeof value.event_type === "string" &&
    "event_data" in value &&
    typeof value.event_data === "object" &&
    value.event_data !== null &&
    !Array.isArray(value.event_data) &&
    "user" in value &&
    typeof value.user === "object" &&
    value.user !== null &&
    "email" in value.user &&
    typeof value.user.email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.user.email) &&
    (!("name" in value.user) ||
      typeof value.user.name === "string" ||
      value.user.name === null)
  );
}
