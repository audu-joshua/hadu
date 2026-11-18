export function isPhoneNumber(value: unknown): value is string {
  return normalizeNigerianPhoneNumber(value) !== null;
}

export function normalizeNigerianPhoneNumber(value: unknown) {
  const nationalNumber = getNigerianNationalNumber(value);
  return /^[1-9]\d{9}$/.test(nationalNumber)
    ? `+234${nationalNumber}`
    : null;
}

export function getNigerianNationalNumber(value: unknown) {
  if (typeof value !== "string") {
    return "";
  }

  const trimmed = value.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (
    (trimmed.startsWith("+234") && digits.length >= 3) ||
    (digits.startsWith("234") && digits.length === 13)
  ) {
    digits = digits.slice(3);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits;
}
