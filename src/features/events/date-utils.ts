const YOLA_TIME_ZONE = "Africa/Lagos";
const YOLA_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: YOLA_TIME_ZONE,
});

export function formatEventDate(date: string): string {
  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: YOLA_TIME_ZONE,
  }).format(new Date(date));
}

export function formatEventTime(date: string): string {
  return new Intl.DateTimeFormat("en-NG", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: YOLA_TIME_ZONE,
  }).format(new Date(date));
}

export function formatNaira(amount: number): string {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getYolaDateKey(date: string | Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: YOLA_TIME_ZONE,
  }).formatToParts(date instanceof Date ? date : new Date(date));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function getEndOfYolaDay(date: string | Date): Date {
  const [year, month, day] = getYolaDateKey(date).split("-").map(Number);
  const yolaDayEndAsUtc = Date.UTC(year, month - 1, day, 23, 59, 59, 999);
  const formattedParts = YOLA_DATE_TIME_FORMATTER.formatToParts(
    new Date(yolaDayEndAsUtc),
  );
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(formattedParts.find((item) => item.type === type)?.value ?? 0);
  const representedAsUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
    999,
  );
  const yolaOffset = representedAsUtc - yolaDayEndAsUtc;

  return new Date(yolaDayEndAsUtc - yolaOffset);
}
