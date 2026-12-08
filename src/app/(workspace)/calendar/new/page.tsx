import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventForm } from "@/components/calendar/event-form";
import { createCalendarEventAction } from "@/modules/calendar/actions";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { listCalendarCalendars } from "@/modules/calendar/service";
import { getCalendarSettings } from "@/modules/calendar/settings";
import type { CalendarEvent } from "@/modules/calendar/types";

export default async function NewEventPage({ searchParams }: { searchParams?: Promise<{ startAt?: string; endAt?: string; allDay?: string }> }) {
  await ensureDefaultCategories(); const sp = (await searchParams) ?? {}; const [projects, categories, calendars, settings] = await Promise.all([listProjects(), listCategories(), listCalendarCalendars(), getCalendarSettings()]); const timeZone = settings.timeZone; const startAt = sp.startAt ? new Date(sp.startAt) : new Date(); const endAt = sp.endAt ? new Date(sp.endAt) : new Date(startAt.getTime() + settings.defaultEventDuration * 60_000); const now = new Date().toISOString();
  const defaultValues: CalendarEvent = { id: "", eventId: "", instanceId: "", title: "", description: "", location: "", startAt: startAt.toISOString(), endAt: endAt.toISOString(), originalStartAt: startAt.toISOString(), originalEndAt: endAt.toISOString(), allDay: sp.allDay === "true", timeZone, type: "PROFISSIONAL", categoryId: null, projectId: null, calendarId: calendars[0]?.id ?? null, color: calendars[0]?.color ?? "#1a73e8", recurrence: null, reminders: settings.defaultReminders.map((minutesBefore) => ({ minutesBefore })), participants: [], isRecurring: false, isException: false, recurrenceOverrideOf: null, recurrenceOriginalStartAt: null, relatedTaskId: null, createdAt: now, updatedAt: now };
  return <div className="mx-auto max-w-3xl space-y-6"><div><h1 className="text-2xl font-semibold tracking-tight">Novo evento</h1><p className="text-sm text-muted-foreground">Adicione um compromisso à sua agenda.</p></div><Card><CardHeader><CardTitle>Dados do evento</CardTitle><CardDescription>Eventos e tarefas com prazo compartilham a mesma agenda.</CardDescription></CardHeader><CardContent><EventForm action={createCalendarEventAction} projects={projects.map((p) => ({ id: p.id, name: p.name }))} categories={categories.map((c) => ({ id: c.id, name: c.name }))} calendars={calendars} defaultValues={defaultValues} submitLabel="Criar evento" /></CardContent></Card></div>;
}
