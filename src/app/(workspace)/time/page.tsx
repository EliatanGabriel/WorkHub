import { Button } from "@/components/ui/button";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { PomodoroTimer } from "@/components/pomodoro-timer";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listTasks } from "@/modules/tasks/service";
import { listProjects } from "@/modules/projects/service";
import { listDemands } from "@/modules/demands/service";
import { getRunningTimer, listTimeEntries, listTimers, getTimeSummary } from "@/modules/time/service";
import { pauseTimerAction, resumeTimerAction, stopTimerAction, startTimerAction, addManualTimeAction, deleteTimeEntryAction } from "@/modules/time/actions";
import { formatDate } from "@/lib/dates";

function fmt(minutes: number) { const h = Math.floor(minutes / 60); const m = minutes % 60; return h > 0 ? `${h}h ${m}min` : `${m}min`; }

export default async function TimePage() {
  const [tasks, projects, demands, running, timers, entries, summary] = await Promise.all([
    listTasks({ sort: "created_desc" }), listProjects(), listDemands(),
    getRunningTimer(), listTimers(), listTimeEntries(), getTimeSummary(),
  ]);
  const taskOptions = tasks.map(({ task }) => task);
  return (
    <div className="space-y-6">
      <TutorialHint
        id="time"
        title="Como usar Registro de Tempo"
        steps={[
          { title: "Cronômetro", description: "Inicie o cronômetro vinculado a uma tarefa ou demanda." },
          { title: "Manual", description: "Registre apontamentos manuais com data, duração e descrição." },
          { title: "Relatórios", description: "Visualize o tempo gasto por projeto, demanda e tarefa em Relatórios." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Registro de tempo</h1><p className="text-sm text-muted-foreground">Cronômetro e apontamentos manuais vinculados a tarefas, projetos e demandas.</p></div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card><CardHeader><CardTitle>Total apontado</CardTitle></CardHeader><CardContent><p className="text-3xl font-semibold">{fmt(summary.totalMinutes)}</p><p className="text-sm text-muted-foreground">{summary.count} apontamentos</p></CardContent></Card>
        <Card className="md:col-span-2"><CardHeader><CardTitle>Cronômetro</CardTitle></CardHeader><CardContent className="space-y-3">
          {running ? <div className="flex flex-wrap items-center gap-3"><Badge className="animate-pulse">Em execução</Badge><span className="text-sm">{taskOptions.find((t) => t.id === running.taskId)?.title ?? projects.find((p) => p.id === running.projectId)?.name ?? "Sem vínculo"}</span><form action={pauseTimerAction.bind(null, running.id)}><Button type="submit" size="sm" variant="secondary">Pausar</Button></form><form action={stopTimerAction.bind(null, running.id)}><Button type="submit" size="sm">Finalizar</Button></form></div>
            : <form action={startTimerAction} className="grid gap-2 md:grid-cols-4"><select name="taskId" aria-label="Tarefa" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Sem tarefa</option>{taskOptions.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select><select name="projectId" aria-label="Projeto" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Sem projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Input name="description" placeholder="Descrição" /><Button type="submit">Iniciar</Button></form>}
          {timers.filter((t) => t.status === "PAUSED").length > 0 && <div className="space-y-1 text-sm">{timers.filter((t) => t.status === "PAUSED").map((t) => <div key={t.id} className="flex items-center gap-2"><Badge variant="secondary">Pausado</Badge><span className="flex-1">{t.description ?? t.id.slice(0, 8)} · {fmt(t.accumulatedMinutes)}</span><form action={resumeTimerAction.bind(null, t.id)}><Button type="submit" size="sm" variant="outline">Retomar</Button></form><form action={stopTimerAction.bind(null, t.id)}><Button type="submit" size="sm">Finalizar</Button></form></div>)}</div>}
        </CardContent></Card>
      </div>

      <PomodoroTimer />

      <Card><CardHeader><CardTitle>Apontamento manual</CardTitle></CardHeader><CardContent>
        <form action={addManualTimeAction} className="grid gap-2 md:grid-cols-6">
          <select name="taskId" aria-label="Tarefa" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Tarefa</option>{taskOptions.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
          <select name="projectId" aria-label="Projeto" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select name="demandId" aria-label="Demanda" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Demanda</option>{demands.map(({ demand }) => <option key={demand.id} value={demand.id}>{demand.title}</option>)}</select>
          <Input name="date" type="date" required aria-label="Data" defaultValue={new Date().toISOString().slice(0, 10)} />
          <Input name="startTime" type="time" required aria-label="Início" defaultValue="09:00" />
          <Input name="endTime" type="time" required aria-label="Fim" defaultValue="10:00" />
          <Input name="description" placeholder="Descrição" className="md:col-span-5" />
          <Button type="submit">Adicionar</Button>
        </form>
      </CardContent></Card>

      <Card><CardHeader><CardTitle>Apontamentos ({entries.length})</CardTitle></CardHeader><CardContent><div className="overflow-x-auto"><Table>
        <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Tarefa</TableHead><TableHead>Projeto</TableHead><TableHead>Descrição</TableHead><TableHead>Origem</TableHead><TableHead>Duração</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{entries.map(({ entry, task, project }) => <TableRow key={entry.id}>
          <TableCell>{formatDate(entry.startedAt)}</TableCell><TableCell>{task?.title ?? "—"}</TableCell><TableCell>{project?.name ?? "—"}</TableCell><TableCell>{entry.description ?? "—"}</TableCell><TableCell><Badge variant="outline">{entry.source}</Badge></TableCell><TableCell className="font-medium">{fmt(entry.durationMinutes)}</TableCell>
          <TableCell><form action={deleteTimeEntryAction.bind(null, entry.id)}><Button type="submit" size="sm" variant="ghost">Excluir</Button></form></TableCell>
        </TableRow>)}
        {entries.length === 0 && <TableRow><TableCell colSpan={7} className="text-muted-foreground">Nenhum apontamento.</TableCell></TableRow>}
        </TableBody>
      </Table></div></CardContent></Card>
    </div>
  );
}
