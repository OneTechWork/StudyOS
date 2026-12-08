export const STUDYOS_TIMEZONE_COOKIE = "studyos_tz";

const WEEKDAY_TO_MONDAY_INDEX: Record<string, number> = {
  Mon: 0,
  Tue: 1,
  Wed: 2,
  Thu: 3,
  Fri: 4,
  Sat: 5,
  Sun: 6,
};

export interface ZonedDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateKey: string; // YYYY-MM-DD
  mondayIndex: number; // 0 = Monday ... 6 = Sunday
}

export function isValidTimeZone(tz: string | null | undefined): tz is string {
  if (!tz || typeof tz !== "string") return false;
  const trimmed = tz.trim();
  if (!trimmed || trimmed.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function resolveSafeTimeZone(preferred?: string | null): string {
  if (isValidTimeZone(preferred)) {
    return preferred.trim();
  }
  try {
    const systemTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (isValidTimeZone(systemTz)) return systemTz;
  } catch {
    // Fallback below
  }
  return "UTC";
}

export function getZonedDateParts(
  date: Date,
  timeZone?: string | null,
): ZonedDateParts {
  const safeTz = resolveSafeTimeZone(timeZone);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    hourCycle: "h23",
  });

  const parts = formatter.formatToParts(date);
  let year = 1970;
  let month = 1;
  let day = 1;
  let hour = 0;
  let minute = 0;
  let second = 0;
  let weekday = "Mon";

  for (const part of parts) {
    if (part.type === "year") year = Number(part.value);
    else if (part.type === "month") month = Number(part.value);
    else if (part.type === "day") day = Number(part.value);
    else if (part.type === "hour") hour = Number(part.value) % 24;
    else if (part.type === "minute") minute = Number(part.value);
    else if (part.type === "second") second = Number(part.value);
    else if (part.type === "weekday") weekday = part.value;
  }

  const dateKey = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const mondayIndex = WEEKDAY_TO_MONDAY_INDEX[weekday] ?? 0;

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateKey,
    mondayIndex,
  };
}

export function getDateKeyInTimeZone(
  date: Date,
  timeZone?: string | null,
): string {
  return getZonedDateParts(date, timeZone).dateKey;
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const shifted = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getDayAndMonthLabels(dateKey: string): {
  dayLabel: string;
  fullDateLabel: string;
} {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) {
    return { dayLabel: dateKey, fullDateLabel: dateKey };
  }
  const noonUtc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return {
    dayLabel: noonUtc.toLocaleDateString("en-US", {
      weekday: "short",
      timeZone: "UTC",
    }),
    fullDateLabel: noonUtc.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }),
  };
}

function getTimeZoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = getZonedDateParts(instant, timeZone);
  const zonedAsUtcMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const utcSecondsMs = Math.floor(instant.getTime() / 1000) * 1000;
  return zonedAsUtcMs - utcSecondsMs;
}

export function getStartOfDayUTCISO(
  dateKey: string,
  timeZone?: string | null,
): string {
  const safeTz = resolveSafeTimeZone(timeZone);
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) {
    return new Date().toISOString();
  }

  const approxUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0);
  const offset1 = getTimeZoneOffsetMs(new Date(approxUtcMs), safeTz);
  const candidate1 = approxUtcMs - offset1;
  const offset2 = getTimeZoneOffsetMs(new Date(candidate1), safeTz);
  const exactStartMs = approxUtcMs - offset2;
  return new Date(exactStartMs).toISOString();
}

export function getStartOfWeekInfo(
  now: Date,
  timeZone?: string | null,
): { mondayDateKey: string; weekStartUTCISO: string; weekStartMs: number } {
  const safeTz = resolveSafeTimeZone(timeZone);
  const parts = getZonedDateParts(now, safeTz);
  const mondayDateKey = addDaysToDateKey(parts.dateKey, -parts.mondayIndex);
  const weekStartUTCISO = getStartOfDayUTCISO(mondayDateKey, safeTz);
  return {
    mondayDateKey,
    weekStartUTCISO,
    weekStartMs: new Date(weekStartUTCISO).getTime(),
  };
}

export function getDaysDifferenceFromKeys(
  targetDateKey: string,
  baseDateKey: string,
): number {
  const [ty, tm, td] = targetDateKey.split("-").map(Number);
  const [by, bm, bd] = baseDateKey.split("-").map(Number);
  if (!ty || !tm || !td || !by || !bm || !bd) return 0;
  const targetMs = Date.UTC(ty, tm - 1, td);
  const baseMs = Date.UTC(by, bm - 1, bd);
  return Math.round((targetMs - baseMs) / (1000 * 60 * 60 * 24));
}
