import {
  addDaysKey,
  daysBetweenKeys,
  getZonedParts,
  normalizeDateKey,
  safeTimeZone,
  startOfWeekKey,
  weekdayFromKey,
  zonedTimeToUtc,
} from "@/lib/calendar-time";
import type { CalendarRecurrence } from "./types";

export type ExpandableCalendarEvent = {
  id: string;
  title?: string;
  startAt: Date;
  endAt: Date | null;
  allDay?: boolean;
  timeZone?: string | null;
  recurrence?: CalendarRecurrence | null;
};

export type CalendarOccurrence = {
  originalStartAt: Date;
  originalEndAt: Date;
  startAt: Date;
  endAt: Date;
};

function validRecurrence(value: CalendarRecurrence | null | undefined): CalendarRecurrence | null {
  if (!value) return null;
  const freq = value.freq;
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freq)) return null;
  return {
    freq,
    interval: Math.max(1, Math.min(365, Math.floor(Number(value.interval) || 1))),
    weekdays: Array.isArray(value.weekdays) ? [...new Set(value.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : undefined,
    until: value.until || undefined,
    count: value.count && value.count > 0 ? Math.floor(value.count) : undefined,
  };
}

function occurrenceEnd(event: ExpandableCalendarEvent, occurrenceStart: Date): Date {
  const start = event.startAt;
  const originalEnd = event.endAt ?? new Date(start.getTime() + 30 * 60_000);
  const duration = Math.max(0, originalEnd.getTime() - start.getTime());

  if (!event.allDay) {
    // Em recorrências, preserve horário local de início/fim em fusos com horário de verão.
    const timeZone = safeTimeZone(event.timeZone ?? "America/Sao_Paulo");
    const pStart = getZonedParts(start, timeZone);
    const pOriginalEnd = getZonedParts(originalEnd, timeZone);
    const startKey = pStart.dateKey;
    const originalEndKey = pOriginalEnd.dateKey;
    const endDayOffset = Math.max(0, daysBetweenKeys(startKey, originalEndKey));
    const pOccurrence = getZonedParts(occurrenceStart, timeZone);
    const endKey = addDaysKey(pOccurrence.dateKey, endDayOffset);
    if (originalEnd.getTime() !== start.getTime()) {
      return zonedTimeToUtc({ dateKey: endKey, hour: pOriginalEnd.hour, minute: pOriginalEnd.minute, second: pOriginalEnd.second }, timeZone);
    }
  }

  if (event.allDay) {
    const timeZone = safeTimeZone(event.timeZone ?? "America/Sao_Paulo");
    const pStart = getZonedParts(start, timeZone);
    const originalEnd = event.endAt ?? zonedTimeToUtc({ dateKey: addDaysKey(pStart.dateKey, 1) }, timeZone);
    const pOriginalEnd = getZonedParts(originalEnd, timeZone);
    const numberOfDays = Math.max(1, daysBetweenKeys(pStart.dateKey, pOriginalEnd.dateKey));
    const pOccurrence = getZonedParts(occurrenceStart, timeZone);
    return zonedTimeToUtc({ dateKey: addDaysKey(pOccurrence.dateKey, numberOfDays) }, timeZone);
  }

  return new Date(occurrenceStart.getTime() + duration);
}

function untilCheck(recurrence: CalendarRecurrence, occurrenceStart: Date, timeZone: string): boolean {
  if (!recurrence.until) return true;
  const until = recurrence.until.trim();
  if (!until) return true;
  const dateOnly = normalizeDateKey(until.slice(0, 10)) && until.length === 10 ? until : null;
  if (dateOnly) return getZonedParts(occurrenceStart, timeZone).dateKey <= dateOnly;
  const untilDate = /Z$|[+-]\d{2}:?\d{2}$/.test(until) ? new Date(until) : new Date(until);
  if (Number.isNaN(untilDate.getTime())) return true;
  return occurrenceStart.getTime() <= untilDate.getTime();
}

function matchDay(recurrence: CalendarRecurrence, originalStartKey: string, key: string, originalWeekday: number): boolean {
  const interval = Math.max(1, recurrence.interval || 1);
  const pKey = { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)), day: Number(key.slice(8, 10)) };
  const pOriginal = { year: Number(originalStartKey.slice(0, 4)), month: Number(originalStartKey.slice(5, 7)), day: Number(originalStartKey.slice(8, 10)) };

  if (recurrence.freq === "DAILY") return daysBetweenKeys(originalStartKey, key) % interval === 0;

  if (recurrence.freq === "WEEKLY") {
    const weekdays = recurrence.weekdays?.length ? recurrence.weekdays : [originalWeekday];
    if (!weekdays.includes(weekdayFromKey(key))) return false;
    const originalWeekStart = startOfWeekKey(originalStartKey, "monday");
    const keyWeekStart = startOfWeekKey(key, "monday");
    return Math.floor(daysBetweenKeys(originalWeekStart, keyWeekStart) / 7) % interval === 0;
  }

  if (recurrence.freq === "MONTHLY") {
    if (pKey.day !== pOriginal.day) return false;
    const monthsSince = (pKey.year - pOriginal.year) * 12 + (pKey.month - pOriginal.month);
    return monthsSince % interval === 0;
  }

  if (recurrence.freq === "YEARLY") {
    if (pKey.month !== pOriginal.month || pKey.day !== pOriginal.day) return false;
    return (pKey.year - pOriginal.year) % interval === 0;
  }

  return false;
}

/** Expande recorrências no fuso do evento, incluindo ocorrências iniciadas antes do período. */
export function expandCalendarEvent(event: ExpandableCalendarEvent, from: Date, to: Date, maxOccurrences = 1000): CalendarOccurrence[] {
  const start = event.startAt;
  if (Number.isNaN(start.getTime())) return [];
  const end = event.endAt && !Number.isNaN(event.endAt.getTime()) ? event.endAt : new Date(start.getTime() + (event.allDay ? 86_400_000 : 30 * 60_000));
  const recurrence = validRecurrence(event.recurrence ?? null);

  if (!recurrence) {
    const occurrenceEndAt = event.endAt ? end : new Date(start.getTime() + 30 * 60_000);
    if (occurrenceEndAt.getTime() < from.getTime() || start.getTime() > to.getTime()) return [];
    return [{ originalStartAt: start, originalEndAt: occurrenceEndAt, startAt: start, endAt: occurrenceEndAt }];
  }

  const timeZone = safeTimeZone(event.timeZone ?? "America/Sao_Paulo");
  const originalStartParts = getZonedParts(start, timeZone);
  const originalStartKey = originalStartParts.dateKey;
  const originalWeekday = originalStartParts.weekday;
  const hour = originalStartParts.hour; const minute = originalStartParts.minute; const second = originalStartParts.second;
  const results: CalendarOccurrence[] = [];
  let generated = 0;
  let cursorKey = originalStartKey;
  let scans = 0;
  const horizonDays = Math.max(400, (recurrence.count ?? 366) * (recurrence.interval || 1) * 32 + 40);
  const scanLimitKey = (() => {
    const rangeEndKey = getZonedParts(to, timeZone).dateKey;
    const eventHorizon = addDaysKey(originalStartKey, horizonDays);
    return eventHorizon < rangeEndKey ? rangeEndKey : eventHorizon;
  })();

  while (cursorKey <= scanLimitKey && scans < 8000 && generated < maxOccurrences) {
    if (matchDay(recurrence, originalStartKey, cursorKey, originalWeekday)) {
      const occurrenceStart = cursorKey === originalStartKey
        ? start
        : zonedTimeToUtc({ dateKey: cursorKey, hour, minute, second }, timeZone);

      // Ocorrências antes do início real são ignoradas; o cursor começa no dia original.
      if (occurrenceStart.getTime() >= start.getTime() - 1000) {
        if (!untilCheck(recurrence, occurrenceStart, timeZone)) break;
        if (recurrence.count && generated >= recurrence.count) break;
        generated += 1;
        const occurrenceEndAt = occurrenceEnd(event, occurrenceStart);
        if (occurrenceEndAt.getTime() >= from.getTime() && occurrenceStart.getTime() <= to.getTime()) {
          results.push({ originalStartAt: occurrenceStart, originalEndAt: occurrenceEndAt, startAt: occurrenceStart, endAt: occurrenceEndAt });
        }
        if (occurrenceStart.getTime() > to.getTime()) break;
      }
    }
    cursorKey = addDaysKey(cursorKey, 1);
    scans += 1;
  }
  return results;
}

/** Quantidade de ocorrências geradas até (exclusive) uma data. */
export function countOccurrencesBefore(event: ExpandableCalendarEvent, before: Date): number {
  const expanded = expandCalendarEvent(
    { ...event, recurrence: event.recurrence ? { ...event.recurrence, until: undefined, count: event.recurrence.count ?? 1000 } : null },
    event.startAt,
    new Date(before.getTime() - 1),
    1000,
  );
  return expanded.filter((o) => o.originalStartAt.getTime() < before.getTime()).length;
}

export function recurrenceForMode(mode: string, custom?: Partial<CalendarRecurrence>): CalendarRecurrence | null {
  if (!mode || mode === "NONE") return null;
  if (mode === "CUSTOM") {
    return validRecurrence({
      freq: (custom?.freq ?? "DAILY") as CalendarRecurrence["freq"],
      interval: custom?.interval ?? 1,
      weekdays: custom?.weekdays,
      until: custom?.until,
      count: custom?.count,
    });
  }
  if (["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(mode)) return { freq: mode as CalendarRecurrence["freq"], interval: 1 };
  return null;
}

export function makeDateKeyForTimeZone(date: Date, timeZone: string): string { return getZonedParts(date, timeZone).dateKey; }
export function isoDateKey(dateKey: string): string { return dateKey; }
