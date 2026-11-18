import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getPaystackMode,
  isPaystackSecretForMode,
  isPaystackSubaccountReady,
} from "./paystack-mode";

test("uses live mode only for Vercel production deployments", () => {
  assert.equal(getPaystackMode("production"), "live");
  assert.equal(getPaystackMode("preview"), "test");
  assert.equal(getPaystackMode("development"), "test");
  assert.equal(getPaystackMode(undefined), "test");
});

test("accepts only the key prefix configured for the deployment mode", () => {
  assert.equal(isPaystackSecretForMode("sk_live_example", "live"), true);
  assert.equal(isPaystackSecretForMode("sk_test_example", "live"), false);
  assert.equal(isPaystackSecretForMode("sk_test_example", "test"), true);
  assert.equal(isPaystackSecretForMode("sk_live_example", "test"), false);
  assert.equal(isPaystackSecretForMode(undefined, "test"), false);
});

test("requires a subaccount created in the active Paystack mode", () => {
  assert.equal(isPaystackSubaccountReady("ACCT_example", "test", "test"), true);
  assert.equal(isPaystackSubaccountReady("ACCT_example", "test", "live"), false);
  assert.equal(isPaystackSubaccountReady(null, "live", "live"), false);
});
