import Link from "next/link";
import { Plus } from "lucide-react";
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
      <div className="flex items-center justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Calendário</h1><p className="text-sm text-muted-foreground">Tarefas com prazo e eventos em um só lugar.</p></div><Button render={<Link href="/calendar/new" />}><Plus className="size-4" />Novo evento</Button></div>
      <div className="flex flex-wrap gap-2 items-center">
        <Button variant={view==="month"?"default":"outline"} size="sm" render={<Link href={`/calendar?view=month&date=${iso(base)}`} />}>Mensal</Button>
        <Button variant={view==="week"?"default":"outline"} size="sm" render={<Link href={`/calendar?view=week&date=${iso(base)}`} />}>Semanal</Button>
        <Button variant={view==="day"?"default":"outline"} size="sm" render={<Link href={`/calendar?view=day&date=${iso(base)}`} />}>Diária</Button>
        <div className="ml-auto flex gap-2"><Button variant="outline" size="sm" render={<Link href={`/calendar?view=${view}&date=${iso(prev)}`} />}>Anterior</Button><Button variant="outline" size="sm" render={<Link href={`/calendar?view=${view}&date=${iso(new Date())}`} />}>Hoje</Button><Button variant="outline" size="sm" render={<Link href={`/calendar?view=${view}&date=${iso(next)}`} />}>Próximo</Button></div>
      </div>

      <div className={`grid gap-4 ${view==="day"?"lg:grid-cols-[1fr_320px]":"lg:grid-cols-[1fr_320px]"}`}>
        <Card><CardHeader><CardTitle className="text-base">{view==="month"?base.toLocaleDateString("pt-BR",{month:"long",year:"numeric"}):view==="week"?`Semana de ${formatDate(from)}`:formatDate(base)}</CardTitle></CardHeader><CardContent>
          <div className={`grid gap-2 ${view==="month"?"grid-cols-7":"grid-cols-1 md:grid-cols-2 xl:grid-cols-3"}`}>
            {days.map((d) => { const dayItems = itemsByDay.get(toDateKey(d)) ?? []; return (
              <div key={d.toISOString()} className="border rounded-md p-2 min-h-28"><div className="text-xs font-medium mb-2">{d.toLocaleDateString("pt-BR",{weekday:"short",day:"2-digit",month:view==="month"?"2-digit":undefined})}</div><div className="space-y-1">
                {dayItems.map((i)=><Link key={`${i.kind}-${i.id}`} href={i.href} className="block text-xs rounded px-2 py-1 bg-muted hover:bg-muted/80 truncate"><span className="mr-1">{i.kind==="task"?"🗒":"📅"}</span>{i.title}</Link>)}
                {dayItems.length===0 && <div className="text-xs text-muted-foreground">—</div>}
              </div></div>
            ); })}
          </div>
        </CardContent></Card>

        <Card><CardHeader><CardTitle className="text-base">Detalhes</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
          {selected ? (
            <>
              <div className="font-medium">{selected.event.title}</div>
              <div className="text-muted-foreground">{formatDateTime(selected.event.startAt)}{selected.event.endAt ? ` — ${formatDateTime(selected.event.endAt)}` : ""}</div>
              <div><Badge variant="outline">{selected.event.type}</Badge></div>
              <div className="whitespace-pre-wrap">{selected.event.description || "Sem descrição."}</div>
              <div className="flex gap-2"><Button size="sm" variant="outline" render={<Link href={`/calendar/${selected.event.id}/edit`} />}>Editar</Button></div>
            </>
          ) : <p className="text-muted-foreground">Clique em um evento para ver detalhes. Tarefas abrem na página da tarefa.</p>}
        </CardContent></Card>
      </div>
    </div>
  );
}
