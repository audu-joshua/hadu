import assert from "node:assert/strict";
import { test } from "node:test";
import { getCreateEventDraftContactEmail } from "./create-event-draft";

test("reads the event contact email for account creation without changing it", () => {
  assert.equal(
    getCreateEventDraftContactEmail({ contactEmail: "  owner@example.com  " }),
    "owner@example.com",
  );
});

test("does not prefill a missing or invalid event contact email", () => {
  assert.equal(getCreateEventDraftContactEmail(null), null);
  assert.equal(getCreateEventDraftContactEmail({ contactEmail: "not-an-email" }), null);
});
