import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { listCalendarEvents } from "@/modules/calendar/service";
import { listTasks } from "@/modules/tasks/service";
import { ensureDefaultCategories } from "@/modules/categories/service";
import { getSettings } from "@/modules/settings/service";
import { formatDateTime, formatDate, toDateKey } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59); }
function startOfWeek(d: Date, weekStartsOn: "sunday" | "monday" = "sunday") { const x = new Date(d); const day = x.getDay(); const offset = weekStartsOn === "monday" ? (day === 0 ? 6 : day - 1) : day; x.setDate(x.getDate() - offset); x.setHours(0,0,0,0); return x; }
function endOfWeek(d: Date, weekStartsOn: "sunday" | "monday" = "sunday") { const x = startOfWeek(d, weekStartsOn); x.setDate(x.getDate()+6); x.setHours(23,59,59,999); return x; }

const WEEKDAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const WEEKDAYS_MON = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; event?: string }> }) {
  await ensureDefaultCategories();
  const sp = await searchParams;
  const settings = await getSettings();
  const weekStartsOn = settings.system.weekStartsOn;
  const view = sp.view === "week" || sp.view === "day" ? sp.view : "month";
  const base = sp.date ? new Date(`${sp.date}T00:00:00`) : new Date();
  const from = view === "day" ? new Date(base.getFullYear(),base.getMonth(),base.getDate()) : view === "week" ? startOfWeek(base, weekStartsOn) : startOfMonth(base);
  const to = view === "day" ? new Date(base.getFullYear(),base.getMonth(),base.getDate(),23,59,59) : view === "week" ? endOfWeek(base, weekStartsOn) : endOfMonth(base);
  const prev = new Date(base); const next = new Date(base);
  if (view === "month") { prev.setMonth(prev.getMonth()-1); next.setMonth(next.getMonth()+1); }
  else if (view === "week") { prev.setDate(prev.getDate()-7); next.setDate(next.getDate()+7); }
  else { prev.setDate(prev.getDate()-1); next.setDate(next.getDate()+1); }
  const iso = (d: Date) => d.toISOString().slice(0,10);

  const [events, tasks] = await Promise.all([listCalendarEvents({ from, to }), listTasks({ sort: "due_asc", dueFrom: from, dueTo: to })]);
  const taskItems = tasks.filter(({ task }) => task.dueDate && task.dueDate >= from && task.dueDate <= to).map(({ task, project }) => ({ id: task.id, kind: "task" as const, title: task.title, date: task.dueDate!, href: `/tasks/${task.id}`, meta: project?.name ?? task.status }));
  const eventItems = events.map(({ event, project }) => ({ id: event.id, kind: "event" as const, title: event.title, date: event.startAt, href: `/calendar?view=${view}&date=${iso(base)}&event=${event.id}`, meta: project?.name ?? event.type }));
  const items = [...taskItems, ...eventItems].sort((a,b)=>a.date.getTime()-b.date.getTime());
  const itemsByDay = new Map<string, typeof items>();
  for (const item of items) {
    const key = toDateKey(item.date);
    const dayItems = itemsByDay.get(key) ?? [];
    dayItems.push(item);
    itemsByDay.set(key, dayItems);
  }
  const selected = sp.event ? events.find((e) => e.event.id === sp.event) : null;

  const days: Date[] = [];
  if (view === "month") {
    const first = startOfMonth(base); const start = startOfWeek(first, weekStartsOn);
    for (let i=0;i<42;i++){ const d=new Date(start); d.setDate(start.getDate()+i); days.push(d); }
  } else if (view === "week") {
    const start = startOfWeek(base, weekStartsOn); for (let i=0;i<7;i++){ const d=new Date(start); d.setDate(start.getDate()+i); days.push(d); }
  } else { days.push(from); }

  const todayKey = toDateKey(new Date());
  const weekdays = weekStartsOn === "monday" ? WEEKDAYS_MON : WEEKDAYS;

  return (
    <div className="space-y-6">
      <TutorialHint
        id="calendar"
        title="Como usar Calendário"
        steps={[
          { title: "Visualizar", description: "Alterne entre visão mensal, semanal e diária." },
          { title: "Criar evento", description: "Clique em 'Novo evento' para adicionar compromissos." },
          { title: "Tarefas", description: "Tarefas com prazo aparecem automaticamente no calendário." },
        ]}
      />

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
            <CalendarDays className="size-6 text-primary" />
            Calendário
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">Tarefas com prazo e eventos em um só lugar.</p>
        </div>
        <Button render={<Link href="/calendar/new" />} className="w-full sm:w-auto">
          <Plus className="size-4" /> Novo evento
        </Button>
      </div>

      {/* Navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl bg-muted/50 p-1 gap-1">
          {(["month", "week", "day"] as const).map((v) => (
            <Button
              key={v}
              variant={view === v ? "default" : "ghost"}
              size="sm"
              className="rounded-lg"
              render={<Link href={`/calendar?view=${v}&date=${iso(base)}`} />}
            >
              {v === "month" ? "Mensal" : v === "week" ? "Semanal" : "Diária"}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2 justify-center sm:justify-end">
          <Button variant="outline" size="sm" className="rounded-lg" render={<Link href={`/calendar?view=${view}&date=${iso(prev)}`} />}>
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg min-w-[100px]" render={<Link href={`/calendar?view=${view}&date=${iso(new Date())}`} />}>
            Hoje
          </Button>
          <Button variant="outline" size="sm" className="rounded-lg" render={<Link href={`/calendar?view=${view}&date=${iso(next)}`} />}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      {/* Main content */}
      <div className={`grid gap-4 ${view === "day" ? "lg:grid-cols-[1fr_360px]" : "lg:grid-cols-[1fr_360px]"}`}>
        <Card className="overflow-hidden">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-semibold flex items-center gap-2">
              <span className="text-gradient">
                {view === "month"
                  ? base.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
                  : view === "week"
                  ? `Semana de ${formatDate(from)}`
                  : formatDate(base)}
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {view === "month" && (
              <div className="grid grid-cols-7 gap-1 mb-2">
                {weekdays.map((wd) => (
                  <div key={wd} className="text-center text-xs font-medium text-muted-foreground py-2">
                    {wd}
                  </div>
                ))}
              </div>
            )}
            <div className={`grid gap-1.5 ${view === "month" ? "grid-cols-7" : "grid-cols-1 md:grid-cols-2 xl:grid-cols-3"}`}>
              {days.map((d) => {
                const dayItems = itemsByDay.get(toDateKey(d)) ?? [];
                const isToday = toDateKey(d) === todayKey;
                const isCurrentMonth = d.getMonth() === base.getMonth();
                return (
                  <div
                    key={d.toISOString()}
                    className={`relative rounded-xl border p-2 min-h-[100px] transition-all duration-200 hover:shadow-sm ${
                      isToday
                        ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20"
                        : isCurrentMonth || view !== "month"
                        ? "border-border/50 bg-card hover:border-primary/30"
                        : "border-border/30 bg-muted/30 opacity-50"
                    }`}
                  >
                    <div className={`text-xs font-semibold mb-1.5 flex items-center justify-between ${
                      isToday ? "text-primary" : "text-muted-foreground"
                    }`}>
                      <span>{d.getDate()}</span>
                      {isToday && (
                        <span className="size-1.5 rounded-full bg-primary" />
                      )}
                    </div>
                    <div className="space-y-1">
                      {dayItems.map((i) => (
                        <Link
                          key={`${i.kind}-${i.id}`}
                          href={i.href}
                          className={`block text-xs rounded-lg px-2 py-1 truncate transition-colors hover:shadow-sm ${
                            i.kind === "task"
                              ? "bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-950/60"
                              : "bg-primary/10 text-primary hover:bg-primary/20"
                          }`}
                        >
                          <span className="mr-1">{i.kind === "task" ? "🗒" : "📅"}</span>
                          {i.title}
                        </Link>
                      ))}
                      {dayItems.length === 0 && (
                        <div className="text-xs text-muted-foreground/40 text-center py-2">—</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Sidebar details */}
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="size-4 text-muted-foreground" />
              Detalhes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            {selected ? (
              <>
                <div className="space-y-1">
                  <div className="font-semibold text-base">{selected.event.title}</div>
                  <div className="text-muted-foreground text-xs flex items-center gap-1">
                    <Clock className="size-3" />
                    {formatDateTime(selected.event.startAt)}
                    {selected.event.endAt ? ` — ${formatDateTime(selected.event.endAt)}` : ""}
                  </div>
                </div>
                <div>
                  <Badge variant="outline" className="text-xs">{selected.event.type}</Badge>
                </div>
                <div className="text-sm whitespace-pre-wrap text-muted-foreground">
                  {selected.event.description || "Sem descrição."}
                </div>

                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant="outline" className="rounded-lg" render={<Link href={`/calendar/${selected.event.id}/edit`} />}>
                    Editar
                  </Button>
                </div>
              </>
            ) : (
              <div className="py-8 text-center">
                <CalendarDays className="size-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground text-sm">Clique em um evento para ver detalhes.</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Tarefas abrem na página da tarefa.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}