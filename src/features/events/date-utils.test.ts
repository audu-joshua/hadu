import assert from "node:assert/strict";
import { test } from "node:test";
import { getEndOfYolaDay, getYolaDateKey } from "./date-utils";

test("gets the Yola end-of-day instant for a one-day event", () => {
  const endOfDay = getEndOfYolaDay(new Date("2026-11-18T12:00:00.000Z"));

  assert.equal(endOfDay.toISOString(), "2026-11-18T22:59:59.999Z");
  assert.equal(getYolaDateKey(endOfDay), "2026-11-18");
});

test("uses the final date of a multi-day event", () => {
  const eventEnd = new Date("2026-11-20T23:30:00.000Z");
  const invitationExpiry = getEndOfYolaDay(eventEnd);

  assert.equal(getYolaDateKey(invitationExpiry), "2026-11-21");
  assert.equal(invitationExpiry.toISOString(), "2026-11-21T22:59:59.999Z");
});
