import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getNigerianNationalNumber,
  normalizeNigerianPhoneNumber,
} from "./contact-validation";

test("normalizes Nigerian phone numbers with national and international prefixes", () => {
  for (const phone of [
    "08012345678",
    "8012345678",
    "+234 801 234 5678",
    "2348012345678",
  ]) {
    assert.equal(normalizeNigerianPhoneNumber(phone), "+2348012345678");
  }
});

test("rejects malformed Nigerian phone numbers", () => {
  for (const phone of ["", "0801234567", "080123456789", "+1 202 555 0142"]) {
    assert.equal(normalizeNigerianPhoneNumber(phone), null);
  }
});

test("returns national digits for the reusable phone input", () => {
  assert.equal(getNigerianNationalNumber("+234 801 234 5678"), "8012345678");
  assert.equal(getNigerianNationalNumber("08012345678"), "8012345678");
});
