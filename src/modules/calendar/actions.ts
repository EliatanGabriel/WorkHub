"use server";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { CalendarEventInput, CalendarEventType, CalendarParticipant, CalendarRecurrence, CalendarReminder, RecurrenceScope } from "./types";
import { createCalendarEvent, deleteCalendarEvent, updateCalendarEvent } from "./service";

function s(fd: FormData, k: string) { return String(fd.get(k) ?? ""); }

function jsonField<T>(fd: FormData, key: string, fallback: T): T { const value = s(fd, key); if (!value) return fallback; try { return JSON.parse(value) as T; } catch { return fallback; } }
function participantsFromField(fd: FormData): CalendarParticipant[] {
  const value = s(fd, "participants"); if (!value) return [];
  if (value.trim().startsWith("[")) return jsonField(fd, "participants", [] as CalendarParticipant[]);
  return value.split(/[;,\n]/).map((email) => email.trim()).filter(Boolean).map((email) => ({ email }));
}

function calendarEventInputFromFormData(fd: FormData): CalendarEventInput {
  const recurrence = jsonField<CalendarRecurrence | null>(fd, "recurrence", null); const reminders = jsonField<CalendarReminder[]>(fd, "reminders", []); const allDay = s(fd, "allDay") === "on" || s(fd, "allDay") === "true" || s(fd, "allDay") === "1";
  return {
    title: s(fd, "title"), description: s(fd, "description"), location: s(fd, "location"), startAt: s(fd, "startAt"), endAt: s(fd, "endAt"), allDay, timeZone: s(fd, "timeZone") || "America/Sao_Paulo",
    type: (s(fd, "type") || "PROFISSIONAL") as CalendarEventType, categoryId: s(fd, "categoryId"), projectId: s(fd, "projectId"), calendarId: s(fd, "calendarId"), color: s(fd, "color"), recurrence, reminders, participants: participantsFromField(fd), relatedTaskId: s(fd, "relatedTaskId"),
  };
}

function rev(id?: string) { revalidatePath("/calendar"); revalidatePath("/dashboard"); if (id) revalidatePath(`/calendar/${id}/edit`); }

export async function createCalendarEventAction(fd: FormData) { await assertAccess(); const id = await createCalendarEvent(calendarEventInputFromFormData(fd)); await logActivity({ action: "created", entityType: "calendar_event", entityId: id, metadata: { title: s(fd, "title") } }); rev(id); redirect(`/calendar?event=${id}`); }
export async function createCalendarEventInlineAction(fd: FormData) { await assertAccess(); const id = await createCalendarEvent(calendarEventInputFromFormData(fd)); await logActivity({ action: "created", entityType: "calendar_event", entityId: id }); rev(id); return id; }
export async function updateCalendarEventAction(id: string, fd: FormData) {
  await assertAccess(); const scope = (s(fd, "scope") || "ALL") as RecurrenceScope; const originalStartAt = s(fd, "originalStartAt") || null; const originalEndAt = s(fd, "originalEndAt") || null; const resultId = await updateCalendarEvent(id, calendarEventInputFromFormData(fd), { scope, originalStartAt, originalEndAt }); await logActivity({ action: "updated", entityType: "calendar_event", entityId: resultId, metadata: { scope } }); rev(id); rev(resultId); redirect(`/calendar?event=${resultId}`);
}
export async function deleteCalendarEventAction(id: string, scope: RecurrenceScope = "ALL", originalStartAt?: string | null) { await assertAccess(); await deleteCalendarEvent(id, { scope, originalStartAt }); await logActivity({ action: "deleted", entityType: "calendar_event", entityId: id, metadata: { scope } }); rev(id); redirect("/calendar"); }
