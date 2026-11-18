import assert from "node:assert/strict";
import { test } from "node:test";
import { createTicketQrToken, hashSecureToken } from "./ticket-tokens";

test("ticket QR tokens are tied to both the order credential and ticket", () => {
  const ticketId = "9a7f12f4-18b5-48c8-8fee-2b482c80ff69";
  const accessToken = "order-access-token";
  const token = createTicketQrToken(accessToken, ticketId);
  const tokenHash = hashSecureToken(token);

  assert.match(token, new RegExp(`^${ticketId}\\.[A-Za-z0-9_-]+$`));
  assert.match(tokenHash, /^[a-f0-9]{64}$/);
  assert.equal(
    tokenHash,
    hashSecureToken(createTicketQrToken(accessToken, ticketId)),
  );
  assert.notEqual(
    token,
    createTicketQrToken("another-order-access-token", ticketId),
  );
  assert.notEqual(
    token,
    createTicketQrToken(accessToken, "different-ticket-id"),
  );
});
