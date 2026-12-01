import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { listProjects, listMilestoneDetails } from "@/modules/projects/service";
import { listTasks } from "@/modules/tasks/service";
import { listDemands } from "@/modules/demands/service";
import { listTaskDependencies } from "@/modules/tasks/service";
import { formatDate } from "@/lib/dates";

const DAY = 86_400_000;

function dateRange(rows: { start: Date | null; end: Date | null }[]) {
  const dates = rows.flatMap((r) => [r.start, r.end]).filter(Boolean) as Date[];
  const today = new Date();
  dates.push(today);
  if (dates.length === 0) return { min: today, max: new Date(today.getTime() + 30 * DAY), days: 30 };
  const min = new Date(Math.min(...dates.map((d) => d.getTime())));
  const max = new Date(Math.max(...dates.map((d) => d.getTime())));
  min.setDate(min.getDate() - 2);
  max.setDate(max.getDate() + 2);
  const days = Math.max(14, Math.min(180, Math.ceil((max.getTime() - min.getTime()) / DAY) + 1));
  return { min, max, days };
}

function pct(date: Date, min: Date, days: number) {
  return Math.max(0, Math.min(100, ((date.getTime() - min.getTime()) / DAY / days) * 100));
}

export default async function GanttPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const [projects, milestones, taskRows, demandRows] = await Promise.all([
    listProjects(), listMilestoneDetails(), listTasks({ projectId: sp.projectId, sort: "due_asc" }), listDemands(),
  ]);
  const projectId = sp.projectId;
  const filteredMilestones = projectId ? milestones.filter((m) => m.projectId === projectId) : milestones;
  const filteredDemands = projectId ? demandRows.filter(({ demand }) => demand.projectId === projectId) : demandRows;
  const tasks = taskRows.map(({ task }) => task);
  const dependencies = await Promise.all(tasks.slice(0, 50).map((t) => listTaskDependencies({ taskId: t.id })));
  const rows = [
    ...filteredMilestones.map((m) => ({ id: m.id, label: m.name, kind: "Milestone", href: `/projects/${m.projectId}`, start: m.startDate, end: m.endDate, status: m.status })),
    ...filteredDemands.filter(({ demand }) => demand.dueDate).map(({ demand }) => ({ id: demand.id, label: demand.title, kind: demand.type, href: `/demands/${demand.id}`, start: demand.dueDate, end: demand.dueDate, status: demand.status })),
    ...tasks.filter((t) => t.startDate || t.dueDate).slice(0, 80).map((t) => ({ id: t.id, label: t.title, kind: "Tarefa", href: `/tasks/${t.id}`, start: t.startDate ?? t.dueDate, end: t.dueDate, status: t.status })),
  ];
  const range = dateRange(rows.map((r) => ({ start: r.start, end: r.end })));
  const todayPct = pct(new Date(), range.min, range.days);
  const depCount = dependencies.reduce((acc, list) => acc + list.length, 0);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="gantt"
        title="Como usar Cronograma"
        steps={[
          { title: "Visualizar", description: "Veja milestones, demandas e tarefas em linha do tempo." },
          { title: "Filtrar", description: "Filtre por projeto para focar em um escopo específico." },
          { title: "Dependências", description: "Demandas com dependências são exibidas com suas relações." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Cronograma (Gantt)</h1><p className="text-sm text-muted-foreground">Linha do tempo de milestones, demandas e tarefas com dependências.</p></div>
      <Card><CardHeader><CardTitle>Filtro</CardTitle></CardHeader><CardContent><form className="flex flex-wrap gap-2"><select name="projectId" aria-label="Projeto" defaultValue={projectId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todos os projetos</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Button type="submit" size="sm" variant="secondary">Filtrar</Button></form></CardContent></Card>

      <Card><CardHeader><CardTitle>{rows.length} itens · {depCount} dependências</CardTitle></CardHeader><CardContent>
        <div className="overflow-x-auto"><div className="min-w-[900px]">
          <div className="mb-2 flex border-b pb-1 text-[10px] text-muted-foreground"><div className="w-56 shrink-0">Item</div><div className="relative flex-1">{Array.from({ length: 6 }, (_, i) => <span key={i} className="absolute" style={{ left: `${(i / 5) * 100}%` }}>{formatDate(new Date(range.min.getTime() + (i / 5) * range.days * DAY))}</span>)}</div></div>
          {rows.map((row) => {
            const start = row.start ?? row.end;
            const end = row.end ?? row.start;
            if (!start || !end) return null;
            const left = pct(start, range.min, range.days);
            const width = Math.max(1, pct(end, range.min, range.days) - left);
            const overdue = end < new Date() && row.status !== "CONCLUIDA" && row.status !== "CANCELADA";
            return <div key={row.id} className="flex items-center border-b py-1.5 text-sm"><div className="w-56 shrink-0 truncate pr-2"><Link href={row.href} className="hover:underline">{row.label}</Link><p className="text-[10px] text-muted-foreground">{row.kind} · {formatDate(start)} → {formatDate(end)}</p></div><div className="relative h-6 flex-1 rounded bg-muted/40"><div className={`absolute top-1 h-4 rounded ${overdue ? "bg-destructive/70" : "bg-primary/70"}`} style={{ left: `${left}%`, width: `${width}%` }} /><div className="absolute top-0 h-6 w-px bg-foreground/20" style={{ left: `${todayPct}%` }} /></div></div>;
          })}
          {rows.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground" role="status">Nenhum item com datas no período selecionado.</p>}
        </div></div>
        <p className="mt-3 text-xs text-muted-foreground">A linha vertical marca hoje ({formatDate(new Date())}). Barras vermelhas indicam atraso.</p>
      </CardContent></Card>
    </div>
  );
}
