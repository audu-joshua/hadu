import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getTeamAccessLockReason,
  invitationMatchesAccount,
} from "./team-access";

test("team access remains available until the end of the event day in Yola", () => {
  const eventStartsAt = new Date("2026-11-20T12:00:00.000Z");
  assert.equal(
    getTeamAccessLockReason({
      eventStatus: "published",
      eventStartsAt,
      eventEndsAt: eventStartsAt,
      memberStatus: "active",
      revoked: false,
      now: new Date("2026-11-20T20:00:00.000Z"),
    }),
    null,
  );
  assert.equal(
    getTeamAccessLockReason({
      eventStatus: "published",
      eventStartsAt,
      eventEndsAt: eventStartsAt,
      memberStatus: "active",
      revoked: false,
      now: new Date("2026-11-21T00:00:00.000Z"),
    }),
    "event_ended",
  );
});

test("revoked and disabled team access is locked", () => {
  const shared = {
    eventStatus: "published",
    eventStartsAt: new Date("2026-11-20T12:00:00.000Z"),
    eventEndsAt: null,
    now: new Date("2026-11-20T14:00:00.000Z"),
  };
  assert.equal(
    getTeamAccessLockReason({
      ...shared,
      memberStatus: "disabled",
      revoked: true,
    }),
    "revoked",
  );
  assert.equal(
    getTeamAccessLockReason({
      ...shared,
      memberStatus: "disabled",
      revoked: false,
    }),
    "disabled",
  );
});

test("only verified matching account emails can link delegated access", () => {
  assert.equal(
    invitationMatchesAccount({
      accountEmail: "STAFF@example.com",
      emailVerified: true,
      invitationEmail: "staff@example.com",
    }),
    true,
  );
  assert.equal(
    invitationMatchesAccount({
      accountEmail: "staff@example.com",
      emailVerified: false,
      invitationEmail: "staff@example.com",
    }),
    false,
  );
  assert.equal(
    invitationMatchesAccount({
      accountEmail: "other@example.com",
      emailVerified: true,
      invitationEmail: "staff@example.com",
    }),
    false,
  );
});
