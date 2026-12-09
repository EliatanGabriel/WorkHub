"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Flame,
  ListChecks,
  MoreHorizontal,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createPersonalHabitAction, deletePersonalHabitAction, togglePersonalHabitAction } from "@/modules/personal/actions";
import type { listPersonalHabits } from "@/modules/personal/service";

type Habit = Awaited<ReturnType<typeof listPersonalHabits>>[number];
type Frequency = Habit["frequency"];

const FREQUENCY_LABELS: Record<Frequency, string> = { DAILY: "Diário", WEEKDAYS: "Dias úteis", WEEKLY: "Semanal", CUSTOM: "Dias específicos" };
const selectClass = "h-9 w-full rounded-md border bg-background px-3 text-sm";

function SummaryItem({ label, value }: { label: string; value: number }) {
  return <div className="rounded-lg border bg-card px-3 py-2.5"><p className="text-[11px] font-medium text-muted-foreground">{label}</p><p className="mt-1 text-lg font-semibold tabular-nums">{value}</p></div>;
}

function FieldLabel({ children }: { children: React.ReactNode }) { return <span className="text-xs font-medium text-muted-foreground">{children}</span>; }

function HabitCard({ habit, week, month, dateKey }: { habit: Habit; week: string[]; month: string[]; dateKey: string }) {
  const [expanded, setExpanded] = useState(false);
  const recentDates = new Set(habit.recent.map((entry) => entry.date));
  const frequencyLabel = FREQUENCY_LABELS[habit.frequency];

  return (
    <article className={`rounded-lg border bg-card px-3 py-2.5 transition-colors hover:border-border ${habit.doneToday ? "opacity-80" : ""}`}>
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => setExpanded((value) => !value)} className="min-w-0 flex-1 text-left" aria-expanded={expanded}>
          <span className="block truncate text-sm font-medium">{habit.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><Tag className="size-3" />{habit.category ?? frequencyLabel}</span>
            <span className="inline-flex items-center gap-1"><Flame className="size-3" />Sequência {habit.streak}</span>
            <span>Meta {habit.weeklyCompleted}/{habit.targetDays}</span>
            <span>{habit.progressPercent}%</span>
          </span>
        </button>

        <form action={togglePersonalHabitAction.bind(null, habit.id, dateKey)} className="shrink-0">
          <Button type="submit" size="sm" variant={habit.doneToday ? "secondary" : "default"}>{habit.doneToday ? "Concluído hoje" : "Marcar hoje"}</Button>
        </form>
        <button type="button" onClick={() => setExpanded((value) => !value)} className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted" aria-label={expanded ? "Recolher" : "Expandir"}>
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
        <details className="relative shrink-0">
          <summary className="cursor-pointer list-none rounded-md p-1.5 text-muted-foreground hover:bg-muted [&::-webkit-details-marker]:hidden" aria-label="Ações do hábito"><MoreHorizontal className="size-4" /></summary>
          <div className="absolute right-0 z-20 mt-1 w-44 rounded-lg border bg-popover p-1.5 shadow-lg">
            <form action={deletePersonalHabitAction.bind(null, habit.id)}>
              <Button type="submit" variant="ghost" size="sm" className="w-full justify-start text-destructive hover:text-destructive"><Trash2 className="size-3.5" /> Excluir</Button>
            </form>
          </div>
        </details>
      </div>

      {expanded && (
        <div className="mt-3 space-y-4 border-t pt-3">
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span>Consistência semanal</span><span>{habit.weeklyCompleted}/{habit.targetDays} · {habit.progressPercent}%</span></div>
            <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, habit.progressPercent)}%` }} /></div>
          </div>
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-muted-foreground"><span>Calendário de acompanhamento</span><span>{habit.completedTotal} registros</span></div>
            <div className="flex gap-1">{week.map((date) => <div key={date} title={date} className={`h-6 flex-1 rounded ${recentDates.has(date) ? "bg-primary" : "bg-muted"}`} />)}</div>
            <div className="mt-3 grid grid-cols-10 gap-1">{month.map((date) => <div key={date} title={date} className={`size-3 rounded-sm ${recentDates.has(date) ? "bg-primary" : "bg-muted"}`} />)}</div>
            <p className="mt-3 text-xs text-muted-foreground">{frequencyLabel}{habit.frequency === "CUSTOM" ? ` · ${(habit.weekdays ?? []).join(", ") || "dias não definidos"}` : ""}</p>
          </div>
        </div>
      )}
    </article>
  );
}

export function PersonalHabits({ habits, week, month, dateKey }: { habits: Habit[]; week: string[]; month: string[]; dateKey: string }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [frequencyFilter, setFrequencyFilter] = useState("");

  useEffect(() => {
    if (!createOpen) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") setCreateOpen(false); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen]);

  const categories = useMemo(() => [...new Set(habits.map((habit) => habit.category).filter((value): value is string => Boolean(value)))].sort(), [habits]);
  const filtered = habits.filter((habit) => {
    if (categoryFilter && habit.category !== categoryFilter) return false;
    if (frequencyFilter && habit.frequency !== frequencyFilter) return false;
    const normalized = query.trim().toLowerCase();
    return !normalized || `${habit.name} ${habit.category ?? ""}`.toLowerCase().includes(normalized);
  });
  const summary = { total: habits.length, doneToday: habits.filter((habit) => habit.doneToday).length, scheduledToday: habits.filter((habit) => habit.scheduledToday).length };

  async function handleCreate(formData: FormData) { await createPersonalHabitAction(formData); setCreateOpen(false); }

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h1 className="text-2xl font-semibold tracking-tight">Hábitos</h1><p className="mt-1 text-sm text-muted-foreground">Construa consistência e acompanhe seu progresso.</p></div>
        <Button type="button" onClick={() => setCreateOpen(true)} className="shrink-0">+ Novo hábito</Button>
      </header>

      <section aria-label="Resumo dos hábitos" className="grid grid-cols-3 gap-2">
        <SummaryItem label="Hábitos ativos" value={summary.total} />
        <SummaryItem label="Concluídos hoje" value={summary.doneToday} />
        <SummaryItem label="Programados hoje" value={summary.scheduledToday} />
      </section>

      <section className="rounded-xl border bg-card p-3">
        <div className="grid gap-2 lg:grid-cols-[1fr_1fr_1fr]">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pesquisar hábitos" className="pl-9" aria-label="Pesquisar hábitos" /></div>
          <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className={selectClass} aria-label="Filtrar por categoria"><option value="">Todas as categorias</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select>
          <select value={frequencyFilter} onChange={(event) => setFrequencyFilter(event.target.value)} className={selectClass} aria-label="Filtrar por frequência"><option value="">Todas as frequências</option>{(Object.keys(FREQUENCY_LABELS) as Frequency[]).map((frequency) => <option key={frequency} value={frequency}>{FREQUENCY_LABELS[frequency]}</option>)}</select>
        </div>
      </section>

      <section className="space-y-3" aria-label="Meus hábitos">
        {filtered.length ? filtered.map((habit) => <HabitCard key={habit.id} habit={habit} week={week} month={month} dateKey={dateKey} />) : <div className="rounded-xl border border-dashed px-6 py-10 text-center"><ListChecks className="mx-auto size-6 text-muted-foreground" /><p className="mt-3 text-sm text-muted-foreground">{habits.length ? "Nenhum hábito encontrado." : "Você ainda não possui hábitos."}</p>{!habits.length && <Button type="button" size="sm" className="mt-3" onClick={() => setCreateOpen(true)}>Criar meu primeiro hábito</Button>}</div>}
      </section>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6" onClick={() => setCreateOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="new-habit-title" className="w-full max-w-xl rounded-xl border bg-card p-4 shadow-2xl sm:p-5" onClick={(event) => event.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between"><div><h2 id="new-habit-title" className="text-lg font-semibold">Novo hábito</h2><p className="mt-0.5 text-xs text-muted-foreground">Defina ritmo e acompanhe sem complexidade.</p></div><Button type="button" variant="ghost" size="sm" onClick={() => setCreateOpen(false)} aria-label="Fechar"><X className="size-4" /></Button></div>
            <form action={handleCreate} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 sm:col-span-2"><FieldLabel>Nome</FieldLabel><Input name="name" required placeholder="Ex.: Ler todos os dias" autoFocus /></label>
                <label className="space-y-1.5"><FieldLabel>Categoria</FieldLabel><Input name="category" placeholder="Categoria" /></label>
                <label className="space-y-1.5"><FieldLabel>Frequência</FieldLabel><select name="frequency" defaultValue="DAILY" className={selectClass}><option value="DAILY">Diário</option><option value="WEEKDAYS">Dias úteis</option><option value="WEEKLY">Semanal / meta semanal</option><option value="CUSTOM">Dias específicos</option></select></label>
                <label className="space-y-1.5"><FieldLabel>Meta de frequência</FieldLabel><Input name="targetDays" type="number" min={1} defaultValue={1} /></label>
                <label className="space-y-1.5"><FieldLabel>Início</FieldLabel><Input name="startDate" type="date" defaultValue={dateKey} /></label>
              </div>
              <details className="rounded-lg border bg-muted/20 px-3 py-2"><summary className="cursor-pointer text-sm font-medium">Mais opções</summary><div className="mt-3 space-y-3 border-t pt-3"><label className="block space-y-1.5"><FieldLabel>Dias específicos</FieldLabel><Input name="weekdays" placeholder="0,1,3,5" /><span className="block text-[11px] text-muted-foreground">0=domingo · 1=segunda · 2=terça · 3=quarta · 4=quinta · 5=sexta · 6=sábado</span></label></div></details>
              <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button><Button type="submit"><CheckCircle2 className="size-4" /> Criar hábito</Button></div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
