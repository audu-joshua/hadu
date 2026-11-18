import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getAuthenticatedDestination,
  getCreateEventReturnPath,
} from "./return-path";

const draftPath = "/create-event/review/9a7f12f4-18b5-48c8-8fee-2b482c80ff69";

test("preserves a valid event draft return path after authentication", () => {
  const returnTo = getCreateEventReturnPath(draftPath);

  assert.equal(returnTo, draftPath);
  assert.equal(getAuthenticatedDestination(returnTo), draftPath);
});

test("sends authentication without a valid draft return path to the dashboard", () => {
  assert.equal(
    getCreateEventReturnPath("https://example.com/steal-session"),
    undefined,
  );
  assert.equal(getAuthenticatedDestination(), "/dashboard");
});
