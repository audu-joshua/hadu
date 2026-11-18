import { createHash, createHmac } from "node:crypto";

export function createTicketQrToken(accessToken: string, ticketId: string) {
  const signature = createHmac("sha256", accessToken)
    .update(ticketId)
    .digest("base64url");
  return `${ticketId}.${signature}`;
}

export function hashSecureToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
