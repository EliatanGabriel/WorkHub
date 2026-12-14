"use client";
import { useMemo, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/shared/form-select";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatZonedDateInput, formatZonedDateTimeInput } from "@/lib/calendar-time";
import type { CalendarCalendar, CalendarEvent, CalendarRecurrence, RecurrenceFrequency, RecurrenceScope } from "@/modules/calendar/types";

type Opt = { id: string; name: string };
type Props = { action: (fd: FormData) => Promise<void>; projects?: Opt[]; categories?: Opt[]; calendars?: CalendarCalendar[]; relatedTasks?: Opt[]; defaultValues?: CalendarEvent; submitLabel?: string; originalStartAt?: string | null; originalEndAt?: string | null };

export const CALENDAR_COLORS = ["#1a73e8", "#33b679", "#8e24aa", "#e67c73", "#f6bf26", "#f4511e", "#039be5", "#616161", "#3f51b5", "#0b8043", "#d50000", "#009688"];
const WEEKDAYS = [{ value: 0, label: "D" }, { value: 1, label: "S" }, { value: 2, label: "T" }, { value: 3, label: "Q" }, { value: 4, label: "Q" }, { value: 5, label: "S" }, { value: 6, label: "S" }];
const REMINDER_PRESETS = [0, 5, 10, 15, 30, 60, 1440];

function initialRecurrenceMode(recurrence?: CalendarRecurrence | null): string {
  if (!recurrence) return "NONE";
  if (recurrence.interval === 1 && !recurrence.until && !recurrence.count && !(recurrence.weekdays?.length)) return recurrence.freq;
  return "CUSTOM";
}

function field(label: string, children: React.ReactNode, hint?: string) { return <label className="block space-y-1.5"><span className="text-sm font-medium">{label}</span>{children}{hint && <span className="block text-xs text-muted-foreground">{hint}</span>}</label>; }

export function EventForm({ action, projects = [], categories = [], calendars = [], relatedTasks = [], defaultValues, submitLabel = "Salvar", originalStartAt = null, originalEndAt = null }: Props) {
  const event = defaultValues; const timeZone = event?.timeZone ?? "America/Sao_Paulo"; const startDate = event ? new Date(event.startAt) : new Date(); const endDate = event?.endAt ? new Date(event.endAt) : new Date(startDate.getTime() + 30 * 60_000); const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const eventAllDay = event?.allDay ?? false;
  const [startValue, setStartValue] = useState(eventAllDay ? formatZonedDateInput(startDate, timeZone) : formatZonedDateTimeInput(startDate, timeZone)); const [endValue, setEndValue] = useState(() => { if (eventAllDay) { const inclusiveEnd = endDate.getTime() > startDate.getTime() ? new Date(endDate.getTime() - 1) : startDate; return formatZonedDateInput(inclusiveEnd, timeZone); } return formatZonedDateTimeInput(endDate, timeZone); }); const [type, setType] = useState(event?.type ?? "PROFISSIONAL"); const [categoryId, setCategoryId] = useState(event?.categoryId ?? ""); const [projectId, setProjectId] = useState(event?.projectId ?? ""); const [calendarId, setCalendarId] = useState(event?.calendarId ?? calendars[0]?.id ?? ""); const [color, setColor] = useState(event?.color ?? calendars.find((c) => c.id === event?.calendarId)?.color ?? CALENDAR_COLORS[0]); const [participants, setParticipants] = useState((event?.participants ?? []).map((p) => p.email).join(", "));
  const initialRecurrence = event?.recurrence ?? null; const [recurrenceMode, setRecurrenceMode] = useState(initialRecurrenceMode(initialRecurrence)); const [customFreq, setCustomFreq] = useState<RecurrenceFrequency>(initialRecurrence?.freq ?? "DAILY"); const [interval, setIntervalValue] = useState(initialRecurrence?.interval ?? 1); const [weekdays, setWeekdays] = useState<number[]>(initialRecurrence?.weekdays ?? [startDate.getDay()]); const [until, setUntil] = useState(initialRecurrence?.until?.slice(0, 10) ?? ""); const [count, setCount] = useState(initialRecurrence?.count?.toString() ?? ""); const [scope, setScope] = useState<RecurrenceScope>("ALL"); const [reminders, setReminders] = useState<number[]>(event?.reminders?.map((r) => r.minutesBefore) ?? []); const [newReminder, setNewReminder] = useState("10"); const [pending, startTransition] = useTransition(); const [error, setError] = useState<string | null>(null);

  const recurrence = useMemo<CalendarRecurrence | null>(() => { if (recurrenceMode === "NONE") return null; if (recurrenceMode !== "CUSTOM") return { freq: recurrenceMode as RecurrenceFrequency, interval: 1 }; return { freq: customFreq, interval: Math.max(1, Number(interval) || 1), weekdays: customFreq === "WEEKLY" ? weekdays : undefined, until: until || undefined, count: count ? Math.max(1, Number(count) || 1) : undefined }; }, [recurrenceMode, customFreq, interval, weekdays, until, count]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setError(null); const fd = new FormData(e.currentTarget); fd.set("recurrence", JSON.stringify(recurrence)); fd.set("reminders", JSON.stringify(reminders.map((minutesBefore) => ({ minutesBefore })))); fd.set("allDay", allDay ? "true" : "false"); fd.set("originalStartAt", originalStartAt ?? event?.originalStartAt ?? ""); fd.set("originalEndAt", originalEndAt ?? event?.originalEndAt ?? ""); startTransition(async () => { try { await action(fd); } catch (err) { setError(err instanceof Error ? err.message : "Falha ao salvar evento"); } }); }
  function toggleAllDay(checked: boolean) { setAllDay(checked); const startKey = startValue.slice(0, 10); const endKey = endValue.slice(0, 10) || startKey; if (checked) { setStartValue(startKey); setEndValue(endKey); } else { setStartValue(`${startKey}T09:00`); setEndValue(`${endKey}T10:00`); } }
  function toggleWeekday(day: number) { setWeekdays((current) => current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort()); }
  function addReminder() { const minutes = Math.max(0, Math.min(40320, Number(newReminder) || 0)); setReminders((current) => [...new Set([...current, minutes])].sort((a, b) => a - b)); }
  function reminderLabel(minutes: number) { if (minutes === 0) return "No início"; if (minutes < 60) return `${minutes} minutos antes`; if (minutes < 1440) return `${minutes / 60} hora(s) antes`; return `${minutes / 1440} dia(s) antes`; }
  return <form onSubmit={handleSubmit} className="space-y-4">
    {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}
    <input type="hidden" name="type" value={type} /><input type="hidden" name="categoryId" value={categoryId} /><input type="hidden" name="projectId" value={projectId} /><input type="hidden" name="calendarId" value={calendarId} /><input type="hidden" name="color" value={color} /><input type="hidden" name="timeZone" value={timeZone} /><input type="hidden" name="scope" value={scope} />
    {field("Título", <Input id="event-title" name="title" data-testid="event-title" defaultValue={event?.title} placeholder="Adicionar título" required className="text-base" />)}
    <div className="grid gap-3 rounded-lg border p-3 sm:grid-cols-[auto_1fr_1fr] sm:items-end">
      <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={allDay} onChange={(e) => toggleAllDay(e.target.checked)} /> Dia inteiro</label>
      {field("Início", <Input id="event-start" name="startAt" type={allDay ? "date" : "datetime-local"} value={startValue} onChange={(e) => setStartValue(e.target.value)} required data-testid="event-start" />)}
      {field(allDay ? "Término (inclusive)" : "Término", <Input id="event-end" name="endAt" type={allDay ? "date" : "datetime-local"} value={endValue} onChange={(e) => setEndValue(e.target.value)} data-testid="event-end" />)}
    </div>
    {!allDay && <p className="text-xs text-muted-foreground">Fuso horário: {timeZone}. Eventos podem atravessar a meia-noite.</p>}
    {field("Localização", <Input name="location" defaultValue={event?.location ?? ""} placeholder="Adicionar localização" maxLength={500} />)}
    {field("Descrição", <Textarea id="event-description" name="description" defaultValue={event?.description ?? ""} placeholder="Adicionar descrição" rows={3} maxLength={10000} />)}

    <section className="space-y-3 rounded-lg border p-3"><h3 className="text-sm font-semibold">Recorrência</h3>
      <Select value={recurrenceMode} onValueChange={(v) => setRecurrenceMode(v ?? "NONE")}><SelectTrigger aria-label="Recorrência"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="NONE">Não se repete</SelectItem><SelectItem value="DAILY">Diariamente</SelectItem><SelectItem value="WEEKLY">Semanalmente</SelectItem><SelectItem value="MONTHLY">Mensalmente</SelectItem><SelectItem value="YEARLY">Anualmente</SelectItem><SelectItem value="CUSTOM">Personalizado</SelectItem></SelectContent></Select>
      {recurrenceMode === "CUSTOM" && <div className="grid gap-3 sm:grid-cols-2">
        {field("Repetir", <Select value={customFreq} onValueChange={(v) => setCustomFreq((v ?? "DAILY") as RecurrenceFrequency)}><SelectTrigger aria-label="Frequência"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="DAILY">Dias</SelectItem><SelectItem value="WEEKLY">Semanas</SelectItem><SelectItem value="MONTHLY">Meses</SelectItem><SelectItem value="YEARLY">Anos</SelectItem></SelectContent></Select>)}
        {field("Intervalo", <Input type="number" min={1} max={365} value={interval} onChange={(e) => setIntervalValue(Number(e.target.value))} />)}
        {customFreq === "WEEKLY" && <div className="sm:col-span-2"><span className="mb-1 block text-sm font-medium">Dias da semana</span><div className="flex flex-wrap gap-1">{WEEKDAYS.map((day) => <button type="button" key={day.value} onClick={() => toggleWeekday(day.value)} className={`size-8 rounded-full border text-xs ${weekdays.includes(day.value) ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}>{day.label}</button>)}</div></div>}
        {field("Termina em", <Input type="date" value={until} onChange={(e) => setUntil(e.target.value)} />)}
        {field("Ou quantidade de ocorrências", <Input type="number" min={1} max={1000} value={count} onChange={(e) => setCount(e.target.value)} placeholder="Sem limite" />)}
      </div>}
      {recurrence && event?.isRecurring && <Select value={scope} onValueChange={(v) => setScope((v ?? "ALL") as RecurrenceScope)}><SelectTrigger aria-label="Aplicar alterações"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="THIS">Somente este evento</SelectItem><SelectItem value="FOLLOWING">Este e os próximos eventos</SelectItem><SelectItem value="ALL">Todos os eventos da série</SelectItem></SelectContent></Select>}
      {event?.isRecurring && !recurrence && <Select value={scope} onValueChange={(v) => setScope((v ?? "ALL") as RecurrenceScope)}><SelectTrigger aria-label="Aplicar alterações"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="THIS">Somente este evento</SelectItem><SelectItem value="FOLLOWING">Este e os próximos eventos</SelectItem><SelectItem value="ALL">Todos os eventos da série</SelectItem></SelectContent></Select>}
    </section>

    <section className="space-y-3 rounded-lg border p-3"><h3 className="text-sm font-semibold">Notificações</h3>
      <div className="flex flex-wrap gap-1">{REMINDER_PRESETS.map((minutes) => <Button key={minutes} type="button" size="sm" variant="outline" onClick={() => setReminders((current) => [...new Set([...current, minutes])].sort((a, b) => a - b))}>{reminderLabel(minutes)}</Button>)}</div>
      <div className="flex gap-2"><Input type="number" min={0} max={40320} value={newReminder} onChange={(e) => setNewReminder(e.target.value)} aria-label="Minutos antes" /><Button type="button" variant="outline" onClick={addReminder}>Adicionar lembrete</Button></div>
      {reminders.length === 0 ? <p className="text-xs text-muted-foreground">Sem lembretes.</p> : <ul className="space-y-1">{reminders.map((minutes) => <li key={minutes} className="flex items-center justify-between rounded-md bg-muted/50 px-2 py-1 text-sm"><span>{reminderLabel(minutes)}</span><button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => setReminders((current) => current.filter((m) => m !== minutes))} aria-label={`Remover lembrete ${minutes}`}>×</button></li>)}</ul>}
    </section>

    <section className="grid gap-3 rounded-lg border p-3 sm:grid-cols-2"><h3 className="text-sm font-semibold sm:col-span-2">Organização</h3>
      {field("Calendário", <Select value={calendarId || "__none"} onValueChange={(v) => setCalendarId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Calendário"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Pessoal</SelectItem>{calendars.map((calendar) => <SelectItem key={calendar.id} value={calendar.id}><span className="mr-1 inline-block size-2 rounded-full" style={{ backgroundColor: calendar.color }} />{calendar.name}</SelectItem>)}</SelectContent></Select>)}
      {field("Tipo", <Select value={type} onValueChange={(v) => setType((v ?? "PROFISSIONAL") as typeof type)}><SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PROFISSIONAL">Profissional</SelectItem><SelectItem value="PESSOAL">Pessoal</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select>)}
      {field("Cor", <div className="flex flex-wrap items-center gap-1"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="size-8 rounded border" aria-label="Cor personalizada" />{CALENDAR_COLORS.map((c) => <button type="button" key={c} onClick={() => setColor(c)} className={`size-6 rounded-full border ${color === c ? "ring-2 ring-primary ring-offset-1" : ""}`} style={{ backgroundColor: c }} aria-label={`Cor ${c}`} />)}</div>)}
      {field("Categoria", <Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Categoria"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>)}
      {field("Projeto", <Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>)}
      {field("Tarefa relacionada", <FormSelect name="relatedTaskId" defaultValue={event?.relatedTaskId ?? ""} ariaLabel="Tarefa relacionada" triggerClassName="h-9" options={[{ value: "", label: "Sem tarefa relacionada" }, ...relatedTasks.map((task) => ({ value: task.id, label: task.name }))]} />)}
      {field("Participantes", <Input name="participants" value={participants} onChange={(e) => setParticipants(e.target.value)} placeholder="email@exemplo.com, outro@exemplo.com" />, "Lista persistida; convites/compartilhamento dependem de infraestrutura multiusuário.")}
    </section>

    <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end"><Button type="button" variant="outline" onClick={() => history.back()}>Cancelar</Button><Button type="submit" data-testid="event-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button></div>
  </form>;
}
