"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormSelect } from "@/components/shared/form-select";
import type { CalendarSettings, CalendarView } from "@/modules/calendar/types";

const TIME_ZONES = ["America/Sao_Paulo", "America/Fortaleza", "America/Manaus", "America/Recife", "America/Belem", "America/Cuiaba", "America/Rio_Branco", "America/Noronha", "UTC", "Europe/Lisbon", "Europe/London", "America/New_York", "America/Chicago", "America/Los_Angeles", "Asia/Tokyo"];

function field(label: string, children: React.ReactNode, hint?: string) { return <label className="block space-y-1.5"><span className="text-sm font-medium">{label}</span>{children}{hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}</label>; }

export function CalendarSettingsForm({ initial }: { initial: CalendarSettings }) {
  const [value, setValue] = useState(initial); const [reminders, setReminders] = useState(initial.defaultReminders.join(", ")); const [saved, setSaved] = useState(false); const [error, setError] = useState<string | null>(null); const [pending, startTransition] = useTransition();
  function update<K extends keyof CalendarSettings>(key: K, next: CalendarSettings[K]) { setValue((current) => ({ ...current, [key]: next })); setSaved(false); }
  function submit(e: React.FormEvent<HTMLFormElement>) { e.preventDefault(); setError(null); setSaved(false); const payload = { ...value, defaultReminders: reminders.split(/[;,\s]+/).map((x) => Number(x)).filter((x) => Number.isFinite(x) && x >= 0).map((x) => Math.floor(x)) }; startTransition(async () => { try { const res = await fetch("/api/calendar/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }); const json = await res.json().catch(() => ({})) as { error?: string; settings?: CalendarSettings }; if (!res.ok) throw new Error(json.error ?? "Falha ao salvar"); if (json.settings) setValue(json.settings); setReminders(payload.defaultReminders.join(", ")); setSaved(true); } catch (err) { setError(err instanceof Error ? err.message : "Falha ao salvar"); } }); }

  return <form onSubmit={submit} className="space-y-6">
    {error && <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p>}{saved && <p role="status" className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">Configurações salvas.</p>}
    <section className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"><h2 className="text-base font-semibold sm:col-span-2">Regional</h2>
      {field("Idioma", <FormSelect value={value.language} onValueChange={(v) => update("language", v as CalendarSettings["language"])} ariaLabel="Idioma" triggerClassName="h-9" options={[{ value: "pt-BR", label: "Português (Brasil)" }, { value: "en", label: "English" }]} />)}
      {field("Fuso horário", <><Input list="calendar-timezones" value={value.timeZone} onChange={(e) => update("timeZone", e.target.value)} /><datalist id="calendar-timezones">{TIME_ZONES.map((tz) => <option key={tz} value={tz} />)}</datalist></>, "America/Sao_Paulo é o padrão. Fusos IANA e horário de verão são respeitados.")}
      {field("Formato de data", <FormSelect value={value.dateFormat} onValueChange={(v) => update("dateFormat", v as CalendarSettings["dateFormat"])} ariaLabel="Formato de data" triggerClassName="h-9" options={[{ value: "DD/MM/YYYY", label: "DD/MM/YYYY" }, { value: "YYYY-MM-DD", label: "YYYY-MM-DD" }, { value: "MM/DD/YYYY", label: "MM/DD/YYYY" }]} />)}
      {field("Formato de horário", <FormSelect value={value.timeFormat} onValueChange={(v) => update("timeFormat", v as CalendarSettings["timeFormat"])} ariaLabel="Formato de horário" triggerClassName="h-9" options={[{ value: "24", label: "24 horas" }, { value: "12", label: "12 horas (AM/PM)" }]} />)}
      {field("Primeiro dia da semana", <FormSelect value={value.weekStartsOn} onValueChange={(v) => update("weekStartsOn", v as CalendarSettings["weekStartsOn"])} ariaLabel="Primeiro dia da semana" triggerClassName="h-9" options={[{ value: "sunday", label: "Domingo" }, { value: "monday", label: "Segunda-feira" }, { value: "saturday", label: "Sábado" }]} />)}
    </section>
    <section className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"><h2 className="text-base font-semibold sm:col-span-2">Eventos e visualização</h2>
      {field("Duração padrão (minutos)", <Input type="number" min={5} max={480} value={value.defaultEventDuration} onChange={(e) => update("defaultEventDuration", Number(e.target.value))} />)}
      {field("Lembretes padrão", <Input value={reminders} onChange={(e) => setReminders(e.target.value)} placeholder="10, 30, 1440" />, "Minutos antes; vários lembretes separados por vírgula.")}
      {field("Visualização padrão", <FormSelect value={value.defaultView} onValueChange={(v) => update("defaultView", v as CalendarView)} ariaLabel="Visualização padrão" triggerClassName="h-9" options={[{ value: "day", label: "Dia" }, { value: "week", label: "Semana" }, { value: "month", label: "Mês" }, { value: "year", label: "Ano" }, { value: "agenda", label: "Agenda" }]} />)}
      {field("Densidade", <FormSelect value={value.density} onValueChange={(v) => update("density", v as CalendarSettings["density"])} ariaLabel="Densidade" triggerClassName="h-9" options={[{ value: "comfortable", label: "Confortável" }, { value: "compact", label: "Compacta" }]} />)}
      {field("Intervalo de seleção (minutos)", <Input type="number" min={5} max={60} value={value.slotMinutes} onChange={(e) => update("slotMinutes", Number(e.target.value))} />)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.showWeekends} onChange={(e) => update("showWeekends", e.target.checked)} /> Mostrar fins de semana</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.showTasks} onChange={(e) => update("showTasks", e.target.checked)} /> Mostrar tarefas com prazo</label>
    </section>
    <div className="flex gap-2"><Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar configurações"}</Button><Button type="button" variant="outline" render={<Link href="/calendar" />}>Voltar</Button></div>
  </form>;
}
