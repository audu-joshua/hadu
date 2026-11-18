import assert from "node:assert/strict";
import { test } from "node:test";
import { createUuidV4 } from "./crypto-random-uuid";

test("creates an RFC 4122 UUIDv4 from random bytes", () => {
  const uuid = createUuidV4(() =>
    Uint8Array.from({ length: 16 }, (_, index) => index),
  );

  assert.equal(uuid(), "00010203-0405-4607-8809-0a0b0c0d0e0f");
});
