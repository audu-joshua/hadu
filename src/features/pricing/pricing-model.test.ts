import assert from "node:assert/strict";
import { test } from "node:test";
import { calculatePlatformFeeKobo } from "./pricing-model";

test("calculates the platform fee in kobo without rounding ticket prices", () => {
  assert.equal(calculatePlatformFeeKobo(150_000), 7_500);
  assert.equal(calculatePlatformFeeKobo(100), 5);
  assert.equal(calculatePlatformFeeKobo(0), 0);
});
