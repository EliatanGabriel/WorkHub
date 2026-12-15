import { and, asc, eq, gte, inArray, isNull, isNotNull, lte, or, type SQL } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  calendarCalendars,
  calendarEventExceptions,
  calendarEvents,
  calendarReminderSends,
  categories,
  projects,
} from "@/lib/db/schema";
import { calendarEventFormSchema, type CalendarEventFormValues } from "@/lib/validations/organization";
import { getZonedParts, parseCalendarDateTime, safeTimeZone } from "@/lib/calendar-time";
import { countOccurrencesBefore, expandCalendarEvent } from "./recurrence";
import type {
  CalendarCalendar,
  CalendarEvent,
  CalendarEventInput,
  CalendarEventType,
  CalendarParticipant,
  CalendarRecurrence,
  CalendarReminder,
  RecurrenceScope,
} from "./types";

export type CalendarEventRow = typeof calendarEvents.$inferSelect;
export type CalendarCalendarRow = typeof calendarCalendars.$inferSelect;
export type CalendarExceptionRow = typeof calendarEventExceptions.$inferSelect;

type Joins = { category?: typeof categories.$inferSelect | null; project?: typeof projects.$inferSelect | null; calendar?: CalendarCalendarRow | null };
type JoinedEvent = Joins & { event: CalendarEventRow };

export const DEFAULT_CALENDAR_ID = "calendar-personal";
export const DEFAULT_CALENDAR_COLOR = "#1a73e8";
export const DEFAULT_TIME_ZONE = "America/Sao_Paulo";

function normalizeReminders(value: CalendarReminder[] | null | undefined): CalendarReminder[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((r) => ({ minutesBefore: Math.max(0, Math.min(40320, Math.floor(Number(r?.minutesBefore) || 0))) }))
    .filter((r, i, list) => list.findIndex((x) => x.minutesBefore === r.minutesBefore) === i)
    .sort((a, b) => a.minutesBefore - b.minutesBefore);
}

function normalizeParticipants(value: CalendarParticipant[] | null | undefined): CalendarParticipant[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>(); const result: CalendarParticipant[] = [];
  for (const p of value) { const email = String(p?.email ?? "").trim().toLowerCase(); if (!email || seen.has(email)) continue; seen.add(email); result.push({ email, name: p?.name?.trim() || undefined }); }
  return result;
}

function normalizeRecurrence(value: CalendarRecurrence | null | undefined): CalendarRecurrence | null {
  if (!value) return null; if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(value.freq)) return null;
  const result: CalendarRecurrence = { freq: value.freq, interval: Math.max(1, Math.min(365, Math.floor(Number(value.interval) || 1))) };
  const weekdays = Array.isArray(value.weekdays) ? [...new Set(value.weekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b) : [];
  if (weekdays.length) result.weekdays = weekdays; if (value.until?.trim()) result.until = value.until.trim(); if (value.count && Number.isFinite(value.count)) result.count = Math.max(1, Math.min(1000, Math.floor(value.count))); return result;
}

function normalizeColor(value: string | null | undefined): string | null { return value && /^#[0-9A-Fa-f]{6}$/.test(value) ? value.toLowerCase() : null; }
function eventDuration(row: CalendarEventRow): number { return Math.max(0, (row.endAt?.getTime() ?? row.startAt.getTime() + 30 * 60_000) - row.startAt.getTime()); }
function eventEnd(row: CalendarEventRow): Date { return row.endAt ?? new Date(row.startAt.getTime() + eventDuration(row)); }

function normalizeEventInput(input: CalendarEventInput | CalendarEventFormValues): CalendarEventFormValues {
  return calendarEventFormSchema.parse({
    ...input,
    description: input.description ?? "",
    location: input.location ?? "",
    endAt: input.endAt ?? "",
    allDay: input.allDay ?? false,
    timeZone: safeTimeZone(input.timeZone ?? DEFAULT_TIME_ZONE),
    type: input.type ?? "PROFISSIONAL",
    categoryId: input.categoryId ?? "",
    projectId: input.projectId ?? "",
    calendarId: input.calendarId ?? "",
    color: input.color ?? "",
    recurrence: input.recurrence ?? null,
    reminders: input.reminders ?? [],
    participants: input.participants ?? [], relatedTaskId: input.relatedTaskId ?? "",
  });
}

function parseEventDates(data: CalendarEventFormValues): { startAt: Date; endAt: Date } {
  const timeZone = safeTimeZone(data.timeZone ?? DEFAULT_TIME_ZONE); const allDay = data.allDay ?? false;
  let startAt: Date;
  if (allDay) {
    const key = /^\d{4}-\d{2}-\d{2}$/.test(data.startAt) ? data.startAt : getZonedParts(new Date(data.startAt), timeZone).dateKey;
    startAt = parseCalendarDateTime(key, timeZone, "start", true) ?? new Date();
  } else startAt = parseCalendarDateTime(data.startAt, timeZone) ?? new Date();
  let endAt: Date;
  if (data.endAt) {
    if (allDay && /^\d{4}-\d{2}-\d{2}$/.test(data.endAt)) endAt = parseCalendarDateTime(data.endAt, timeZone, "end", true) ?? new Date(startAt.getTime() + 86_400_000);
    else if (allDay) { const d = new Date(data.endAt); endAt = Number.isNaN(d.getTime()) ? new Date(startAt.getTime() + 86_400_000) : d; }
    else endAt = parseCalendarDateTime(data.endAt, timeZone) ?? new Date(startAt.getTime() + 30 * 60_000);
  } else endAt = new Date(startAt.getTime() + (allDay ? 86_400_000 : 30 * 60_000));
  if (endAt.getTime() <= startAt.getTime()) { if (allDay && endAt.getTime() === startAt.getTime()) endAt = new Date(startAt.getTime() + 86_400_000); else throw new Error("Término deve ser depois do início"); }
  return { startAt, endAt };
}

function outputEvent(row: CalendarEventRow, joins: Joins = {}, scheduledStart = row.startAt, scheduledEnd = eventEnd(row), originalStartAt = scheduledStart, originalEndAt = scheduledEnd, isException = Boolean(row.recurrenceOverrideOf)): CalendarEvent {
  const eventId = row.recurrenceOverrideOf ?? row.id; const occurrenceKey = originalStartAt.toISOString();
  const instanceId = row.recurrence ? `${row.id}::${occurrenceKey}` : row.recurrenceOverrideOf ? `${row.recurrenceOverrideOf}::${occurrenceKey}` : row.id;
  return {
    id: row.id, eventId, instanceId, title: row.title, description: row.description ?? null, location: row.location ?? null,
    startAt: scheduledStart.toISOString(), endAt: scheduledEnd.toISOString(), originalStartAt: originalStartAt.toISOString(), originalEndAt: originalEndAt.toISOString(),
    allDay: row.allDay, timeZone: row.timeZone || DEFAULT_TIME_ZONE, type: (row.type ?? "PROFISSIONAL") as CalendarEventType,
    categoryId: row.categoryId ?? null, projectId: row.projectId ?? null, calendarId: row.calendarId ?? null,
    color: row.color ?? joins.calendar?.color ?? DEFAULT_CALENDAR_COLOR, recurrence: row.recurrence ?? null, reminders: normalizeReminders(row.reminders), participants: normalizeParticipants(row.participants),
    isRecurring: Boolean(row.recurrence) || Boolean(row.recurrenceOverrideOf), isException, recurrenceOverrideOf: row.recurrenceOverrideOf ?? null, recurrenceOriginalStartAt: row.recurrenceOriginalStartAt?.toISOString() ?? null, relatedTaskId: row.relatedTaskId ?? null,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
    ...(joins.project ? { projectName: joins.project.name } : {}), ...(joins.category ? { categoryName: joins.category.name } : {}), ...(joins.calendar ? { calendarName: joins.calendar.name, calendarColor: joins.calendar.color } : {}),
  } as CalendarEvent;
}

async function ensureDefaultCalendar(): Promise<void> { const now = new Date(); await db.insert(calendarCalendars).values({ id: DEFAULT_CALENDAR_ID, name: "Trabalho", color: DEFAULT_CALENDAR_COLOR, visible: true, createdAt: now, updatedAt: now }).onConflictDoNothing(); }
async function rawEvent(id: string): Promise<CalendarEventRow | null> { const [event] = await db.select().from(calendarEvents).where(eq(calendarEvents.id, id)).limit(1); return event ?? null; }

async function queryJoined(where: SQL | undefined, projectId?: string): Promise<JoinedEvent[]> {
  const conditions = []; if (where) conditions.push(where); if (projectId) conditions.push(eq(calendarEvents.projectId, projectId));
  return db.select({ event: calendarEvents, category: categories, project: projects, calendar: calendarCalendars }).from(calendarEvents)
    .leftJoin(categories, eq(calendarEvents.categoryId, categories.id)).leftJoin(projects, eq(calendarEvents.projectId, projects.id)).leftJoin(calendarCalendars, eq(calendarEvents.calendarId, calendarCalendars.id))
    .where(conditions.length ? and(...conditions) : undefined).orderBy(asc(calendarEvents.startAt));
}

function dbValuesFromNormalized(data: CalendarEventFormValues, startAt: Date, endAt: Date) {
  return {
    title: data.title, description: data.description || null, location: data.location || null, startAt, endAt, allDay: data.allDay ?? false, timeZone: safeTimeZone(data.timeZone ?? DEFAULT_TIME_ZONE),
    type: data.type ?? "PROFISSIONAL", categoryId: data.categoryId || null, projectId: data.projectId || null, calendarId: data.calendarId || DEFAULT_CALENDAR_ID, color: normalizeColor(data.color),
    recurrence: normalizeRecurrence(data.recurrence ?? null), reminders: normalizeReminders(data.reminders ?? []), participants: normalizeParticipants(data.participants ?? []), relatedTaskId: data.relatedTaskId || null, updatedAt: new Date(),
  };
}

function eventToInput(event: CalendarEventRow, overrides: Partial<CalendarEventInput> = {}): CalendarEventInput {
  return { title: event.title, description: event.description ?? "", location: event.location ?? "", startAt: event.startAt.toISOString(), endAt: eventEnd(event).toISOString(), allDay: event.allDay, timeZone: event.timeZone || DEFAULT_TIME_ZONE,
    type: (event.type ?? "PROFISSIONAL") as CalendarEventType, categoryId: event.categoryId ?? "", projectId: event.projectId ?? "", calendarId: event.calendarId ?? DEFAULT_CALENDAR_ID, color: event.color ?? "", recurrence: event.recurrence ?? null,
    reminders: normalizeReminders(event.reminders), participants: normalizeParticipants(event.participants), relatedTaskId: event.relatedTaskId ?? "", ...overrides };
}

async function clearReminderSends(eventId: string, occurrenceStartAt?: Date, overrideEventId?: string) {
  if (occurrenceStartAt) await db.delete(calendarReminderSends).where(and(eq(calendarReminderSends.eventId, eventId), eq(calendarReminderSends.occurrenceStartAt, occurrenceStartAt))); else await db.delete(calendarReminderSends).where(eq(calendarReminderSends.eventId, eventId));
  if (overrideEventId) await db.delete(calendarReminderSends).where(eq(calendarReminderSends.eventId, overrideEventId));
}

export async function createCalendarEvent(input: CalendarEventInput | CalendarEventFormValues): Promise<string> {
  await ensureDefaultCalendar(); const data = normalizeEventInput(input); const { startAt, endAt } = parseEventDates(data); const id = crypto.randomUUID(); const now = new Date();
  await db.insert(calendarEvents).values({ id, ...dbValuesFromNormalized(data, startAt, endAt), createdAt: now, updatedAt: now }); return id;
}

async function updateSingleEvent(id: string, input: CalendarEventInput | CalendarEventFormValues): Promise<string> {
  await ensureDefaultCalendar(); const data = normalizeEventInput({ ...input, recurrence: null }); const { startAt, endAt } = parseEventDates(data);
  await db.update(calendarEvents).set(dbValuesFromNormalized(data, startAt, endAt)).where(eq(calendarEvents.id, id)); await clearReminderSends(id); return id;
}

async function existingException(eventId: string, originalStartAt: Date): Promise<CalendarExceptionRow | null> { const [e] = await db.select().from(calendarEventExceptions).where(and(eq(calendarEventExceptions.eventId, eventId), eq(calendarEventExceptions.originalStartAt, originalStartAt))).limit(1); return e ?? null; }
async function upsertException(eventId: string, originalStartAt: Date, values: { cancelled?: boolean; overrideEventId?: string | null }) {
  const existing = await existingException(eventId, originalStartAt); const cancelled = values.cancelled ?? existing?.cancelled ?? true; const overrideEventId = values.overrideEventId === undefined ? existing?.overrideEventId ?? null : values.overrideEventId;
  if (existing) await db.update(calendarEventExceptions).set({ cancelled, overrideEventId }).where(eq(calendarEventExceptions.id, existing.id)); else await db.insert(calendarEventExceptions).values({ id: crypto.randomUUID(), eventId, originalStartAt, cancelled, overrideEventId, createdAt: new Date() });
}

async function removeExceptionAndOverride(eventId: string, originalStartAt: Date) { const existing = await existingException(eventId, originalStartAt); if (!existing) return; if (existing.overrideEventId) { await db.delete(calendarEvents).where(eq(calendarEvents.id, existing.overrideEventId)); await clearReminderSends(existing.overrideEventId); } await db.delete(calendarEventExceptions).where(eq(calendarEventExceptions.id, existing.id)); }
async function cancelOccurrence(eventId: string, originalStartAt: Date) { const existing = await existingException(eventId, originalStartAt); if (existing?.overrideEventId) { await db.delete(calendarEvents).where(eq(calendarEvents.id, existing.overrideEventId)); await clearReminderSends(existing.overrideEventId); } await upsertException(eventId, originalStartAt, { cancelled: true, overrideEventId: null }); await clearReminderSends(eventId, originalStartAt); }

async function createSingleEventOverride(eventId: string, originalStartAt: Date, input: CalendarEventInput | CalendarEventFormValues): Promise<string> {
  if (!(await rawEvent(eventId))) throw new Error("Evento não encontrado"); await removeExceptionAndOverride(eventId, originalStartAt); const data = normalizeEventInput({ ...input, recurrence: null }); const { startAt, endAt } = parseEventDates(data); const overrideId = crypto.randomUUID(); const now = new Date();
  await db.insert(calendarEvents).values({ id: overrideId, ...dbValuesFromNormalized(data, startAt, endAt), recurrenceOverrideOf: eventId, recurrenceOriginalStartAt: originalStartAt, createdAt: now, updatedAt: now }); await upsertException(eventId, originalStartAt, { cancelled: false, overrideEventId: overrideId }); await clearReminderSends(eventId, originalStartAt, overrideId); return overrideId;
}

async function removeExceptionsFrom(eventId: string, from: Date) { const exceptions = await db.select().from(calendarEventExceptions).where(eq(calendarEventExceptions.eventId, eventId)); const doomed = exceptions.filter((e) => e.originalStartAt.getTime() >= from.getTime()); for (const exception of doomed) { if (exception.overrideEventId) await db.delete(calendarEvents).where(eq(calendarEvents.id, exception.overrideEventId)); await db.delete(calendarEventExceptions).where(eq(calendarEventExceptions.id, exception.id)); } }

function originalOccurrenceStart(event: CalendarEventRow, value?: Date | string | null): Date { if (value) { const d = new Date(value); if (!Number.isNaN(d.getTime())) return d; } return event.startAt; }

async function splitRecurrenceAt(eventId: string, originalStartAt: Date, input: CalendarEventInput | CalendarEventFormValues): Promise<string> {
  const event = await rawEvent(eventId); if (!event?.recurrence) return updateSingleEvent(eventId, input); if (originalStartAt.getTime() <= event.startAt.getTime()) return updateSingleEvent(eventId, input);
  const recurrence = event.recurrence; const occurrencesBefore = countOccurrencesBefore({ id: event.id, startAt: event.startAt, endAt: event.endAt, allDay: event.allDay, timeZone: event.timeZone, recurrence }, originalStartAt); if (occurrencesBefore === 0) return updateSingleEvent(eventId, input);
  const oldCount = recurrence.count; const oldUntil = recurrence.until; const truncated = { ...recurrence }; delete truncated.until; truncated.count = occurrencesBefore; await db.update(calendarEvents).set({ recurrence: truncated, updatedAt: new Date() }).where(eq(calendarEvents.id, eventId)); await removeExceptionsFrom(eventId, originalStartAt);
  const following = { ...recurrence }; if (oldCount) following.count = Math.max(1, oldCount - occurrencesBefore); else delete following.count; if (oldUntil) following.until = oldUntil; else delete following.until;
  const data = normalizeEventInput(input); const recurrenceChanged = JSON.stringify(data.recurrence ?? null) !== JSON.stringify(recurrence); return createCalendarEvent({ ...data, recurrence: recurrenceChanged && data.recurrence ? data.recurrence : following });
}

export async function updateCalendarEvent(id: string, input: CalendarEventInput | CalendarEventFormValues, options: { scope?: RecurrenceScope; originalStartAt?: Date | string | null; originalEndAt?: Date | string | null } = {}): Promise<string> {
  let event = await rawEvent(id); if (!event) throw new Error("Evento não encontrado"); let eventId = id;
  if (event.recurrenceOverrideOf) {
    if ((options.scope ?? "ALL") === "THIS") return updateSingleEvent(id, input); eventId = event.recurrenceOverrideOf; const original = await rawEvent(eventId); if (!original) throw new Error("Evento original não encontrado"); event = original; options = { ...options, originalStartAt: event.recurrenceOriginalStartAt ?? options.originalStartAt };
  }
  const scope = options.scope ?? "ALL"; if (!event.recurrence) return updateSingleEvent(eventId, input); const occurrenceStart = originalOccurrenceStart(event, options.originalStartAt ?? event.startAt); if (scope === "THIS") return createSingleEventOverride(eventId, occurrenceStart, input); if (scope === "FOLLOWING") return splitRecurrenceAt(eventId, occurrenceStart, input);
  const data = normalizeEventInput(input); let { startAt, endAt } = parseEventDates(data);
  if (options.originalStartAt && occurrenceStart.getTime() !== event.startAt.getTime()) {
    const originalEndAt = options.originalEndAt ? new Date(options.originalEndAt) : new Date(occurrenceStart.getTime() + eventDuration(event)); const validOriginalEndAt = !Number.isNaN(originalEndAt.getTime()) ? originalEndAt : new Date(occurrenceStart.getTime() + eventDuration(event)); const shiftStart = startAt.getTime() - occurrenceStart.getTime(); const shiftEnd = endAt.getTime() - validOriginalEndAt.getTime(); startAt = new Date(event.startAt.getTime() + shiftStart); endAt = new Date(eventEnd(event).getTime() + shiftEnd);
  }
  await db.update(calendarEvents).set(dbValuesFromNormalized(data, startAt, endAt)).where(eq(calendarEvents.id, eventId)); await clearReminderSends(eventId); return eventId;
}

export async function moveCalendarEvent(id: string, patch: {
  startAt: Date | string;
  endAt?: Date | string | null;
  /** Horário atualmente exibido antes da alteração. */
  originalStartAt?: Date | string | null;
  originalEndAt?: Date | string | null;
  /** Chave da ocorrência na série recorrente; diferente de originalStartAt para exceções. */
  recurrenceKey?: Date | string | null;
  scope?: RecurrenceScope;
}): Promise<string> {
  const event = await rawEvent(id); if (!event) throw new Error("Evento não encontrado");
  const newStartAt = new Date(patch.startAt); if (Number.isNaN(newStartAt.getTime())) throw new Error("Data de início inválida");
  const originalStartValid = patch.originalStartAt ? new Date(patch.originalStartAt) : event.startAt; const validOriginalStart = !Number.isNaN(originalStartValid.getTime()) ? originalStartValid : event.startAt;
  const originalEndValid = patch.originalEndAt ? new Date(patch.originalEndAt) : new Date(validOriginalStart.getTime() + eventDuration(event)); const validOriginalEnd = !Number.isNaN(originalEndValid.getTime()) ? originalEndValid : new Date(validOriginalStart.getTime() + eventDuration(event));
  const newEndAt = patch.endAt ? new Date(patch.endAt) : new Date(newStartAt.getTime() + (validOriginalEnd.getTime() - validOriginalStart.getTime())); if (Number.isNaN(newEndAt.getTime()) || newEndAt.getTime() <= newStartAt.getTime()) throw new Error("Término deve ser depois do início");
  const input = eventToInput(event, { startAt: newStartAt.toISOString(), endAt: newEndAt.toISOString() });

  if (!event.recurrenceOverrideOf && !(await rawEvent(id))?.recurrence) {
    await db.update(calendarEvents).set({ startAt: newStartAt, endAt: newEndAt, updatedAt: new Date() }).where(eq(calendarEvents.id, id)); await clearReminderSends(id); return id;
  }

  const rootId = event.recurrenceOverrideOf ?? id; const root = event.recurrenceOverrideOf ? await rawEvent(rootId) : event; if (!root) throw new Error("Evento original não encontrado"); if (!root.recurrence) { await db.update(calendarEvents).set({ startAt: newStartAt, endAt: newEndAt, updatedAt: new Date() }).where(eq(calendarEvents.id, id)); await clearReminderSends(id); return id; }
  const scope = patch.scope ?? "ALL";
  if (event.recurrenceOverrideOf && scope === "THIS") return updateSingleEvent(id, input);
  const recurrenceKeyDate = patch.recurrenceKey ? new Date(patch.recurrenceKey) : event.recurrenceOriginalStartAt ?? validOriginalStart; const recurrenceKeyValid = !Number.isNaN(recurrenceKeyDate.getTime()) ? recurrenceKeyDate : validOriginalStart;

  if (scope === "ALL") {
    const shiftStart = newStartAt.getTime() - validOriginalStart.getTime(); const shiftEnd = newEndAt.getTime() - validOriginalEnd.getTime(); const seriesStart = new Date(root.startAt.getTime() + shiftStart); const seriesEnd = new Date(eventEnd(root).getTime() + shiftEnd);
    // Se houve exceções individuais, preserva-as por padrão em ALL; edições completas podem removê-las explicitamente.
    await db.update(calendarEvents).set({ startAt: seriesStart, endAt: seriesEnd, updatedAt: new Date() }).where(eq(calendarEvents.id, rootId)); await clearReminderSends(rootId); return rootId;
  }

  // Para exceções já existentes editando ESTE evento sem scope explícito, atualiza a override.
  return updateCalendarEvent(rootId, input, { scope, originalStartAt: recurrenceKeyValid, originalEndAt: validOriginalEnd });
}

export async function deleteCalendarEvent(id: string, options: { scope?: RecurrenceScope; originalStartAt?: Date | string | null } = {}): Promise<void> {
  const event = await rawEvent(id); if (!event) return; let eventId = id;
  if (event.recurrenceOverrideOf) { eventId = event.recurrenceOverrideOf; options = { ...options, originalStartAt: event.recurrenceOriginalStartAt ?? options.originalStartAt }; }
  const scope = options.scope ?? "ALL"; const originalEvent = event.recurrenceOverrideOf ? await rawEvent(eventId) : event;
  if (!originalEvent?.recurrence || scope === "ALL") {
    const exceptions = await db.select().from(calendarEventExceptions).where(eq(calendarEventExceptions.eventId, eventId)); const overrideIds = exceptions.map((e) => e.overrideEventId).filter((x): x is string => Boolean(x)); if (event.recurrenceOverrideOf) overrideIds.push(id); if (overrideIds.length) { const unique = [...new Set(overrideIds)]; await db.delete(calendarEvents).where(inArray(calendarEvents.id, unique)); await db.delete(calendarReminderSends).where(inArray(calendarReminderSends.eventId, unique)); } await db.delete(calendarEvents).where(eq(calendarEvents.id, eventId)); await db.delete(calendarReminderSends).where(eq(calendarReminderSends.eventId, eventId)); return;
  }
  const originalStartAt = originalOccurrenceStart(originalEvent, options.originalStartAt ?? originalEvent.startAt); if (scope === "THIS") { await cancelOccurrence(eventId, originalStartAt); return; }
  if (scope === "FOLLOWING") { if (originalStartAt.getTime() <= originalEvent.startAt.getTime()) return deleteCalendarEvent(eventId, { scope: "ALL" }); const recurrence = originalEvent.recurrence!; const occurrencesBefore = countOccurrencesBefore({ id: originalEvent.id, startAt: originalEvent.startAt, endAt: originalEvent.endAt, allDay: originalEvent.allDay, timeZone: originalEvent.timeZone, recurrence }, originalStartAt); if (occurrencesBefore === 0) return deleteCalendarEvent(eventId, { scope: "ALL" }); const remaining = { ...recurrence }; delete remaining.until; remaining.count = occurrencesBefore; await db.update(calendarEvents).set({ recurrence: remaining, updatedAt: new Date() }).where(eq(calendarEvents.id, eventId)); await removeExceptionsFrom(eventId, originalStartAt); await clearReminderSends(eventId); }
}

export async function duplicateCalendarEvent(id: string, originalStartAt?: Date | string | null): Promise<string> { const event = await rawEvent(id); if (!event) throw new Error("Evento não encontrado"); const root = event.recurrenceOverrideOf ? await rawEvent(event.recurrenceOverrideOf) ?? event : event; const input = eventToInput(root, { title: `${root.title} (cópia)` }); if (originalStartAt && !root.recurrence) { const start = new Date(originalStartAt); if (!Number.isNaN(start.getTime())) { const duration = eventDuration(root); input.startAt = start.toISOString(); input.endAt = new Date(start.getTime() + duration).toISOString(); } } return createCalendarEvent(input); }

async function findOriginalOccurrenceEnd(event: CalendarEventRow, originalStartAt: Date): Promise<Date> {
  if (!event.recurrence) return eventEnd(event); const expanded = expandCalendarEvent({ id: event.id, startAt: event.startAt, endAt: event.endAt, allDay: event.allDay, timeZone: event.timeZone, recurrence: event.recurrence }, new Date(originalStartAt.getTime() - 1000), new Date(originalStartAt.getTime() + 1000)); return expanded.find((o) => o.originalStartAt.getTime() === originalStartAt.getTime())?.originalEndAt ?? new Date(originalStartAt.getTime() + eventDuration(event));
}

export async function getCalendarEventById(id: string, originalStartAt?: Date | string | null): Promise<CalendarEvent | null> {
  const [joined] = await db.select({ event: calendarEvents, category: categories, project: projects, calendar: calendarCalendars }).from(calendarEvents).leftJoin(categories, eq(calendarEvents.categoryId, categories.id)).leftJoin(projects, eq(calendarEvents.projectId, projects.id)).leftJoin(calendarCalendars, eq(calendarEvents.calendarId, calendarCalendars.id)).where(eq(calendarEvents.id, id)).limit(1); if (!joined) return null; const event = joined.event;
  if (event.recurrenceOverrideOf) { const original = event.recurrenceOriginalStartAt ?? event.startAt; const root = await rawEvent(event.recurrenceOverrideOf); const originalEnd = root ? await findOriginalOccurrenceEnd(root, original) : original; return outputEvent({ ...event, recurrence: root?.recurrence ?? null }, joined, event.startAt, eventEnd(event), original, originalEnd, true); }
  if (event.recurrence && originalStartAt) { const original = new Date(originalStartAt); if (!Number.isNaN(original.getTime())) { const items = await listCalendarEvents({ from: new Date(original.getTime() - 1000), to: new Date(original.getTime() + 1000) }); return items.find((item) => item.eventId === id && item.originalStartAt === original.toISOString()) ?? outputEvent(event, joined); } }
  return outputEvent(event, joined);
}

export async function listCalendarEvents(range?: { from?: Date; to?: Date; projectId?: string; calendarIds?: string[]; q?: string }): Promise<CalendarEvent[]> {
  await ensureDefaultCalendar(); const from = range?.from ?? new Date(0); const to = range?.to ?? new Date(Date.now() + 366 * 86_400_000); const calendarFilter = range?.calendarIds?.length ? new Set(range.calendarIds) : null; const query = range?.q?.trim().toLowerCase() ?? ""; const result: CalendarEvent[] = [];
  function includeOutput(item: CalendarEvent) { if (calendarFilter && !calendarFilter.has(item.calendarId ?? DEFAULT_CALENDAR_ID)) return; if (query) { const haystack = [item.title, item.description, item.location, ...(item.participants ?? []).map((p) => `${p.name ?? ""} ${p.email}`), (item as CalendarEvent & { calendarName?: string }).calendarName ?? "", (item as CalendarEvent & { projectName?: string }).projectName ?? ""].join(" ").toLowerCase(); if (!haystack.includes(query)) return; } result.push(item); }
  const baseRows = await queryJoined(and(isNull(calendarEvents.recurrenceOverrideOf), lte(calendarEvents.startAt, to), or(isNotNull(calendarEvents.recurrence), gte(calendarEvents.endAt, from))), range?.projectId);
  const recurringIds = baseRows.filter((r) => r.event.recurrence).map((r) => r.event.id);
  const exceptions = recurringIds.length ? await db.select().from(calendarEventExceptions).where(inArray(calendarEventExceptions.eventId, recurringIds)) : [];
  const exceptionByOccurrence = new Map(exceptions.map((e) => [`${e.eventId}|${e.originalStartAt.getTime()}`, e]));
  for (const row of baseRows) {
    const event = row.event; if (calendarFilter && !calendarFilter.has(event.calendarId ?? DEFAULT_CALENDAR_ID)) continue;
    if (event.recurrence) { const occurrences = expandCalendarEvent({ id: event.id, startAt: event.startAt, endAt: event.endAt, allDay: event.allDay, timeZone: event.timeZone, recurrence: event.recurrence }, from, to); for (const occurrence of occurrences) { const key = `${event.id}|${occurrence.originalStartAt.getTime()}`; const exception = exceptionByOccurrence.get(key); if (exception?.cancelled || exception?.overrideEventId) continue; includeOutput(outputEvent(event, row, occurrence.startAt, occurrence.endAt, occurrence.originalStartAt, occurrence.originalEndAt)); } }
    else { const startAt = event.startAt; const endAt = eventEnd(event); if (endAt.getTime() >= from.getTime() && startAt.getTime() <= to.getTime()) includeOutput(outputEvent(event, row, startAt, endAt, startAt, endAt)); }
  }
  const overrideRows = await queryJoined(and(isNotNull(calendarEvents.recurrenceOverrideOf), lte(calendarEvents.startAt, to), gte(calendarEvents.endAt, from)), range?.projectId);
  for (const row of overrideRows) { const event = row.event; if (!event.recurrenceOverrideOf || !event.recurrenceOriginalStartAt) continue; const key = `${event.recurrenceOverrideOf}|${event.recurrenceOriginalStartAt.getTime()}`; const exception = exceptionByOccurrence.get(key); if (!exception || exception.cancelled || exception.overrideEventId !== event.id) continue; const startAt = event.startAt; const endAt = eventEnd(event); if (endAt.getTime() < from.getTime() || startAt.getTime() > to.getTime()) continue; let originalEndAt = event.recurrenceOriginalStartAt; const root = await rawEvent(event.recurrenceOverrideOf); if (root) originalEndAt = await findOriginalOccurrenceEnd(root, event.recurrenceOriginalStartAt); includeOutput(outputEvent({ ...event, recurrence: root?.recurrence ?? null }, row, startAt, endAt, event.recurrenceOriginalStartAt, originalEndAt, true)); }
  return result.sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());
}

export async function listCalendarCalendars(): Promise<CalendarCalendar[]> { await ensureDefaultCalendar(); const rows = await db.select().from(calendarCalendars).orderBy(asc(calendarCalendars.name)); return rows.map((row) => ({ id: row.id, name: row.name, color: row.color, visible: row.visible, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() })); }
export async function createCalendarCalendar(input: { name: string; color?: string }): Promise<string> { const name = input.name.trim(); if (!name) throw new Error("Nome obrigatório"); const id = crypto.randomUUID(); const now = new Date(); await db.insert(calendarCalendars).values({ id, name, color: normalizeColor(input.color) ?? DEFAULT_CALENDAR_COLOR, visible: true, createdAt: now, updatedAt: now }); return id; }
export async function updateCalendarCalendar(id: string, patch: { name?: string; color?: string; visible?: boolean }): Promise<void> { const values: { name?: string; color?: string; visible?: boolean; updatedAt: Date } = { updatedAt: new Date() }; if (patch.name !== undefined) { if (!patch.name.trim()) throw new Error("Nome obrigatório"); values.name = patch.name.trim(); } if (patch.color !== undefined) values.color = normalizeColor(patch.color) ?? DEFAULT_CALENDAR_COLOR; if (patch.visible !== undefined) values.visible = patch.visible; await db.update(calendarCalendars).set(values).where(eq(calendarCalendars.id, id)); }
export async function deleteCalendarCalendar(id: string): Promise<void> { if (id === DEFAULT_CALENDAR_ID) throw new Error("Calendário padrão não pode ser excluído"); await db.update(calendarEvents).set({ calendarId: DEFAULT_CALENDAR_ID, updatedAt: new Date() }).where(eq(calendarEvents.calendarId, id)); await db.delete(calendarCalendars).where(eq(calendarCalendars.id, id)); }
export async function searchCalendarEvents(query: string, range?: { from?: Date; to?: Date; calendarIds?: string[] }): Promise<CalendarEvent[]> { const q = query.trim(); if (!q) return []; return listCalendarEvents({ from: range?.from ?? new Date(0), to: range?.to ?? new Date(Date.now() + 366 * 86_400_000), calendarIds: range?.calendarIds, q }); }
export async function getUpcomingEvents(limit = 5) { const now = new Date(); const to = new Date(now.getTime() + 90 * 86_400_000); const rows = await listCalendarEvents({ from: now, to }); return rows.slice(0, limit); }
