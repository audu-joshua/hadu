export function isPhoneNumber(value: unknown): value is string {
  if (
    typeof value !== "string" ||
    value.length > 30 ||
    !/^[+0-9()\s-]+$/.test(value.trim())
  ) {
    return false;
  }

  const digits = value.replace(/\D/g, "").length;
  return digits >= 7 && digits <= 15;
}
