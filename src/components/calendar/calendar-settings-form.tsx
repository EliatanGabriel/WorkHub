"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
      {field("Idioma", <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={value.language} onChange={(e) => update("language", e.target.value as CalendarSettings["language"])}><option value="pt-BR">Português (Brasil)</option><option value="en">English</option></select>)}
      {field("Fuso horário", <><Input list="calendar-timezones" value={value.timeZone} onChange={(e) => update("timeZone", e.target.value)} /><datalist id="calendar-timezones">{TIME_ZONES.map((tz) => <option key={tz} value={tz} />)}</datalist></>, "America/Sao_Paulo é o padrão. Fusos IANA e horário de verão são respeitados.")}
      {field("Formato de data", <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={value.dateFormat} onChange={(e) => update("dateFormat", e.target.value as CalendarSettings["dateFormat"])}><option value="DD/MM/YYYY">DD/MM/YYYY</option><option value="YYYY-MM-DD">YYYY-MM-DD</option><option value="MM/DD/YYYY">MM/DD/YYYY</option></select>)}
      {field("Formato de horário", <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={value.timeFormat} onChange={(e) => update("timeFormat", e.target.value as CalendarSettings["timeFormat"])}><option value="24">24 horas</option><option value="12">12 horas (AM/PM)</option></select>)}
      {field("Primeiro dia da semana", <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={value.weekStartsOn} onChange={(e) => update("weekStartsOn", e.target.value as CalendarSettings["weekStartsOn"])}><option value="sunday">Domingo</option><option value="monday">Segunda-feira</option><option value="saturday">Sábado</option></select>)}
    </section>
    <section className="grid gap-4 rounded-lg border p-4 sm:grid-cols-2"><h2 className="text-base font-semibold sm:col-span-2">Eventos e visualização</h2>
      {field("Duração padrão (minutos)", <Input type="number" min={5} max={480} value={value.defaultEventDuration} onChange={(e) => update("defaultEventDuration", Number(e.target.value))} />)}
      {field("Lembretes padrão", <Input value={reminders} onChange={(e) => setReminders(e.target.value)} placeholder="10, 30, 1440" />, "Minutos antes; vários lembretes separados por vírgula.")}
      {field("Visualização padrão", <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={value.defaultView} onChange={(e) => update("defaultView", e.target.value as CalendarView)}><option value="day">Dia</option><option value="week">Semana</option><option value="month">Mês</option><option value="year">Ano</option><option value="agenda">Agenda</option></select>)}
      {field("Densidade", <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={value.density} onChange={(e) => update("density", e.target.value as CalendarSettings["density"])}><option value="comfortable">Confortável</option><option value="compact">Compacta</option></select>)}
      {field("Início da grade", <Input type="number" min={0} max={23} value={value.hourStart} onChange={(e) => update("hourStart", Number(e.target.value))} />)}
      {field("Fim da grade", <Input type="number" min={1} max={24} value={value.hourEnd} onChange={(e) => update("hourEnd", Number(e.target.value))} />, "Reservado para preferência; a visualização completa mantém todas as horas acessíveis.")}
      {field("Intervalo de seleção (minutos)", <Input type="number" min={5} max={60} value={value.slotMinutes} onChange={(e) => update("slotMinutes", Number(e.target.value))} />)}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.showWeekends} onChange={(e) => update("showWeekends", e.target.checked)} /> Mostrar fins de semana</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={value.showTasks} onChange={(e) => update("showTasks", e.target.checked)} /> Mostrar tarefas com prazo</label>
    </section>
    <div className="flex gap-2"><Button type="submit" disabled={pending}>{pending ? "Salvando..." : "Salvar configurações"}</Button><Button type="button" variant="outline" render={<Link href="/calendar" />}>Voltar</Button></div>
  </form>;
}
