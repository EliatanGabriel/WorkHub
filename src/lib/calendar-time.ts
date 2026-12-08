export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
  dateKey: string;
  timeKey: string;
};

export type DateKey = string; // YYYY-MM-DD

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string) {
  let fmt = formatterCache.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatterCache.set(timeZone, fmt);
  }
  return fmt;
}

export function safeTimeZone(timeZone?: string | null): string {
  const value = timeZone || "America/Sao_Paulo";
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return "America/Sao_Paulo";
  }
}

export function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const tz = safeTimeZone(timeZone);
  const parts = formatter(tz).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  const hour = Number(get("hour")) % 24;
  const minute = Number(get("minute"));
  const second = Number(get("second"));
  const dateKey = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const timeKey = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const weekday = weekdayFromKey(dateKey);
  return { year, month, day, hour, minute, second, weekday, dateKey, timeKey };
}

export function dateKeyToParts(dateKey: DateKey) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month, day };
}

export function makeDateKey(year: number, month: number, day: number): DateKey {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function normalizeDateKey(value: string): DateKey | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const { year, month, day } = dateKeyToParts(value);
  if (!year || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return value;
}

export function addDaysKey(dateKey: DateKey, amount: number): DateKey {
  const { year, month, day } = dateKeyToParts(dateKey);
  const d = new Date(Date.UTC(year, month - 1, day + amount, 12, 0, 0));
  return makeDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function addMonthsKey(dateKey: DateKey, amount: number): DateKey {
  const { year, month, day } = dateKeyToParts(dateKey);
  const d = new Date(Date.UTC(year, month - 1 + amount, 1, 12, 0, 0));
  const targetDays = daysInMonth(d.getUTCFullYear(), d.getUTCMonth() + 1);
  d.setUTCDate(Math.min(day, targetDays));
  return makeDateKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

export function daysBetweenKeys(a: DateKey, b: DateKey): number {
  const pa = dateKeyToParts(a); const pb = dateKeyToParts(b);
  const da = Date.UTC(pa.year, pa.month - 1, pa.day, 12);
  const db = Date.UTC(pb.year, pb.month - 1, pb.day, 12);
  return Math.round((db - da) / 86_400_000);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0, 12)).getUTCDate();
}

export function weekdayFromKey(dateKey: DateKey): number {
  const { year, month, day } = dateKeyToParts(dateKey);
  return new Date(Date.UTC(year, month - 1, day, 12)).getUTCDay();
}

export function startOfWeekKey(dateKey: DateKey, weekStartsOn: "sunday" | "monday" | "saturday" = "sunday"): DateKey {
  const day = weekdayFromKey(dateKey);
  const start = weekStartsOn === "monday" ? 1 : weekStartsOn === "saturday" ? 6 : 0;
  const offset = (day - start + 7) % 7;
  return addDaysKey(dateKey, -offset);
}

export function startOfMonthKey(dateKey: DateKey): DateKey { return `${dateKey.slice(0, 8)}01`; }
export function endOfMonthKey(dateKey: DateKey): DateKey {
  const { year, month } = dateKeyToParts(dateKey);
  return makeDateKey(year, month, daysInMonth(year, month));
}
export function addMonthsToDateKey(dateKey: DateKey, amount: number): DateKey { return addMonthsKey(dateKey, amount); }
export function yearOfKey(dateKey: DateKey): number { return dateKeyToParts(dateKey).year; }
export function monthOfKey(dateKey: DateKey): number { return dateKeyToParts(dateKey).month; }

export function zonedTimeToUtc(
  value: { dateKey?: DateKey; year?: number; month?: number; day?: number; hour?: number; minute?: number; second?: number },
  timeZone: string,
): Date {
  const key = value.dateKey ?? makeDateKey(value.year ?? 1970, value.month ?? 1, value.day ?? 1);
  const p = dateKeyToParts(key);
  const target = {
    year: p.year,
    month: p.month,
    day: p.day,
    hour: value.hour ?? 0,
    minute: value.minute ?? 0,
    second: value.second ?? 0,
  };
  const targetAsUtc = Date.UTC(target.year, target.month - 1, target.day, target.hour, target.minute, target.second);
  let guess = targetAsUtc;
  for (let i = 0; i < 4; i++) {
    const actual = getZonedParts(new Date(guess), safeTimeZone(timeZone));
    const actualAsUtc = Date.UTC(actual.year, actual.month - 1, actual.day, actual.hour, actual.minute, actual.second);
    const diff = targetAsUtc - actualAsUtc;
    if (diff === 0) break;
    guess += diff;
  }
  return new Date(guess);
}

export function zonedMidnight(dateKey: DateKey, timeZone: string): Date { return zonedTimeToUtc({ dateKey, hour: 0 }, timeZone); }
export function zonedDayRange(dateKey: DateKey, timeZone: string): { from: Date; to: Date } {
  return { from: zonedMidnight(dateKey, timeZone), to: zonedMidnight(addDaysKey(dateKey, 1), timeZone) };
}

export function formatZonedDateTimeInput(date: Date | string | null | undefined, timeZone: string): string {
  if (!date) return "";
  const d = new Date(date); if (Number.isNaN(d.getTime())) return "";
  const p = getZonedParts(d, timeZone);
  return `${p.dateKey}T${p.timeKey}`;
}

export function formatZonedDateInput(date: Date | string | null | undefined, timeZone: string): string {
  if (!date) return "";
  const d = new Date(date); if (Number.isNaN(d.getTime())) return "";
  return getZonedParts(d, timeZone).dateKey;
}

export function formatZonedTime(date: Date | string, timeZone: string, timeFormat: "24" | "12" = "24", locale = "pt-BR"): string {
  const d = new Date(date); if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat(locale, { timeZone: safeTimeZone(timeZone), hour: "2-digit", minute: "2-digit", hourCycle: timeFormat === "24" ? "h23" : "h12" }).format(d);
}

export function formatZonedDate(date: Date | string, timeZone: string, dateFormat: "DD/MM/YYYY" | "YYYY-MM-DD" | "MM/DD/YYYY" = "DD/MM/YYYY", locale = "pt-BR"): string {
  const d = new Date(date); if (Number.isNaN(d.getTime())) return "—";
  const p = getZonedParts(d, timeZone);
  const dd = String(p.day).padStart(2, "0"); const mm = String(p.month).padStart(2, "0");
  if (dateFormat === "YYYY-MM-DD") return `${p.year}-${mm}-${dd}`;
  if (dateFormat === "MM/DD/YYYY") return `${mm}/${dd}/${p.year}`;
  return `${dd}/${mm}/${p.year}`;
}

export function dateKeyToStartUtc(dateKey: DateKey, timeZone: string): Date { return zonedMidnight(dateKey, timeZone); }
export function dateKeyToEndUtc(dateKey: DateKey, timeZone: string): Date { return zonedMidnight(addDaysKey(dateKey, 1), timeZone); }

export function parseCalendarDateTime(value: string, timeZone: string, allDayBoundary?: "start" | "end", allDay = false): Date | null {
  if (!value) return null;
  if (allDay || /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const key = normalizeDateKey(value.slice(0, 10)); if (!key) return null;
    if (allDayBoundary === "end") return zonedMidnight(addDaysKey(key, 1), timeZone);
    return zonedMidnight(key, timeZone);
  }
  if (/Z$|[+-]\d{2}:?\d{2}$/.test(value)) { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; }
  const match = /^(\d{4}-\d{2}-\d{2})[T\s](\d{2}):(\d{2})(?::(\d{2}))?/.exec(value);
  if (!match) { const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d; }
  const key = normalizeDateKey(match[1]); if (!key) return null;
  return zonedTimeToUtc({ dateKey: key, hour: Number(match[2]), minute: Number(match[3]), second: Number(match[4] ?? 0) }, timeZone);
}

export function sameDayKey(a: Date, b: Date, timeZone: string): boolean { return getZonedParts(a, timeZone).dateKey === getZonedParts(b, timeZone).dateKey; }
