import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarReminderSends } from "@/lib/db/schema";
import { getZonedParts } from "@/lib/calendar-time";
import { createNotification } from "@/modules/notifications/service";
import { listCalendarEvents } from "./service";
import { DEFAULT_CALENDAR_SETTINGS } from "./settings";
import type { CalendarEvent } from "./types";

const MAX_REMINDER_MINUTES = 40320;

function reminderMinutes(event: CalendarEvent): number[] { return [...new Set((event.reminders ?? []).map((r) => Math.max(0, Math.floor(Number(r.minutesBefore) || 0))))]; }

export async function processCalendarReminders(now = new Date()): Promise<{ created: number; checked: number }> {
  const from = new Date(now.getTime() - 86_400_000); const to = new Date(now.getTime() + MAX_REMINDER_MINUTES * 60_000 + 86_400_000); const events = await listCalendarEvents({ from, to }); let created = 0; let checked = 0;
  for (const event of events) {
    const occurrenceStartAt = new Date(event.startAt); if (Number.isNaN(occurrenceStartAt.getTime())) continue; const eventId = event.eventId || event.id;
    for (const minutesBefore of reminderMinutes(event)) {
      checked += 1; const reminderAt = new Date(occurrenceStartAt.getTime() - minutesBefore * 60_000); if (reminderAt.getTime() > now.getTime()) continue; if (occurrenceStartAt.getTime() < now.getTime() - 86_400_000) continue;
      const [existing] = await db.select({ id: calendarReminderSends.id }).from(calendarReminderSends).where(and(eq(calendarReminderSends.eventId, eventId), eq(calendarReminderSends.occurrenceStartAt, occurrenceStartAt), eq(calendarReminderSends.minutesBefore, minutesBefore))).limit(1); if (existing) continue;
      const timeZone = event.timeZone || DEFAULT_CALENDAR_SETTINGS.timeZone; const p = getZonedParts(occurrenceStartAt, timeZone); const link = `/calendar?view=day&date=${p.dateKey}&event=${encodeURIComponent(eventId)}&originalStartAt=${encodeURIComponent(event.originalStartAt)}`; const when = new Intl.DateTimeFormat("pt-BR", { timeZone, dateStyle: "short", timeStyle: "short", hourCycle: "h23" }).format(occurrenceStartAt);
      await createNotification({ type: "CALENDAR_EVENT_REMINDER", title: `Lembrete: ${event.title}`, message: `${when}${event.location ? ` · ${event.location}` : ""}`, entityType: "calendar_event", entityId: eventId, link, dedupeKey: `calendar-reminder:${eventId}:${occurrenceStartAt.toISOString()}:${minutesBefore}` });
      try { await db.insert(calendarReminderSends).values({ id: crypto.randomUUID(), eventId, occurrenceStartAt, minutesBefore, sentAt: new Date() }); created += 1; } catch { /* outro processo já registrou este lembrete */ }
    }
  }
  return { created, checked };
}
