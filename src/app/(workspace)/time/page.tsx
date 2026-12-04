import { Clock, ListChecks, CalendarDays } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { PomodoroTimer } from "@/components/pomodoro-timer";
import { listTasks } from "@/modules/tasks/service";
import { listProjects } from "@/modules/projects/service";
import { listDemands } from "@/modules/demands/service";
import { getRunningTimer, listTimeEntries, listTimers, getTimeSummary, getPomodoroStats } from "@/modules/time/service";
import { pauseTimerAction, resumeTimerAction, stopTimerAction, startTimerAction, addManualTimeAction, deleteTimeEntryAction, logPomodoroSessionAction } from "@/modules/time/actions";
import { MainTimer } from "@/components/time/main-timer";
import { ManualEntryForm } from "@/components/time/manual-entry-form";
import { TimeHistory, type TimeHistoryEntry } from "@/components/time/time-history";
import { PomodoroCountIndicator } from "@/components/time/pomodoro-count-indicator";
import { fmtMinutes } from "@/components/time/format";

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }

/** Run a data fetch; on failure log + use a safe default so the page still renders (no schema drift crash). */
async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try { return await fn(); } catch (err) { console.warn(`TimePage: failed to fetch ${label}`, err); return fallback; }
}

export default async function TimePage() {
  const todayStart = startOfDay(new Date());
  const todayEnd = addDays(todayStart, 1);

  const emptySummary = { totalMinutes: 0, count: 0 };
  const [tasks, projects, demands, running, timers, entries, summary, todaySummary, pomodoroStats] = await Promise.all([
    safe("tasks", () => listTasks({ sort: "created_desc" }), []),
    safe("projects", () => listProjects(), []),
    safe("demands", () => listDemands(), []),
    safe("running timer", () => getRunningTimer(), null),
    safe("timers", () => listTimers(), []),
    safe("time entries", () => listTimeEntries(), []),
    safe("summary", () => getTimeSummary(), emptySummary),
    safe("today summary", () => getTimeSummary({ from: todayStart, to: todayEnd }), emptySummary),
    safe("pomodoro stats", () => getPomodoroStats(), { total: 0, minutes: 0 }),
  ]);

  const taskOptions = tasks.map(({ task }) => ({ id: task.id, title: task.title }));
  const projectOptions = projects.map((p) => ({ id: p.id, name: p.name }));
  const demandOptions = demands.map(({ demand }) => ({ id: demand.id, title: demand.title }));
  const pausedTimers = timers.filter((t) => t.status === "PAUSED");

  const historyEntries: TimeHistoryEntry[] = entries.map(({ entry, task, project }) => ({
    id: entry.id,
    startedAt: (entry.startedAt instanceof Date ? entry.startedAt : new Date(entry.startedAt)).toISOString(),
    description: entry.description ?? null,
    source: entry.source,
    durationMinutes: entry.durationMinutes,
    taskTitle: task?.title ?? null,
    projectName: project?.name ?? null,
    projectId: entry.projectId ?? project?.id ?? null,
  }));

  const runningTimer = running
    ? {
        id: running.id,
        taskId: running.taskId,
        projectId: running.projectId,
        description: running.description,
        status: running.status,
        startedAt: running.startedAt,
        accumulatedMinutes: running.accumulatedMinutes,
      }
    : null;

  return (
    <div className="space-y-5">
      <TutorialHint
        id="time"
        title="Como usar Registro de Tempo"
        steps={[
          { title: "Cronômetro", description: "Inicie o cronômetro vinculado a uma tarefa ou demanda." },
          { title: "Pomodoro", description: "Use sessões de foco e pausas com o temporizador Pomodoro." },
          { title: "Manual", description: "Registre apontamentos manuais com data, duração e descrição." },
          { title: "Relatórios", description: "Visualize o tempo gasto por projeto, demanda e tarefa em Relatórios." },
        ]}
      />

      {/* 1. Cabeçalho */}
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Clock className="size-5" /></span>
          <h1 className="text-2xl font-semibold tracking-tight">Registro de tempo</h1>
        </div>
        <p className="text-sm text-muted-foreground">Acompanhe seu tempo de trabalho, organize sessões de foco e registre atividades.</p>
      </header>

      {/* 2. Indicadores */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Indicadores de produtividade">
        <Card className="transition-shadow">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Clock className="size-4" /></span>
            <div className="min-w-0">
              <p className="text-2xl font-semibold leading-none tabular-nums">{fmtMinutes(summary.totalMinutes)}</p>
              <p className="mt-1 truncate text-xs font-medium text-muted-foreground">Tempo total apontado</p>
            </div>
          </CardContent>
        </Card>
        <Card className="transition-shadow">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><ListChecks className="size-4" /></span>
            <div className="min-w-0">
              <p className="text-2xl font-semibold leading-none tabular-nums">{summary.count}</p>
              <p className="mt-1 truncate text-xs font-medium text-muted-foreground">Quantidade de apontamentos</p>
            </div>
          </CardContent>
        </Card>
        <Card className="transition-shadow">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"><CalendarDays className="size-4" /></span>
            <div className="min-w-0">
              <p className="text-2xl font-semibold leading-none tabular-nums">{fmtMinutes(todaySummary.totalMinutes)}</p>
              <p className="mt-1 truncate text-xs font-medium text-muted-foreground">Tempo registrado hoje</p>
            </div>
          </CardContent>
        </Card>
        <PomodoroCountIndicator count={pomodoroStats.total} minutes={pomodoroStats.minutes} />
      </section>

      {/* 3. Controle de tempo: Cronômetro + Pomodoro lado a lado */}
      <section className="grid gap-4 lg:grid-cols-2" aria-label="Controle de tempo">
        <div id="main-timer" className="scroll-mt-24">
          <MainTimer
            running={runningTimer}
            pausedTimers={pausedTimers}
            tasks={taskOptions}
            projects={projectOptions}
            startTimerAction={startTimerAction}
            pauseTimerAction={pauseTimerAction}
            resumeTimerAction={resumeTimerAction}
            stopTimerAction={stopTimerAction}
          />
        </div>
        <div id="pomodoro" className="scroll-mt-24">
          <PomodoroTimer initialCompleted={pomodoroStats.total} projects={projectOptions} tasks={taskOptions} logAction={logPomodoroSessionAction} />
        </div>
      </section>

      {/* 4. Apontamento manual */}
      <section id="manual-entry" className="scroll-mt-24" aria-label="Apontamento manual">
        <ManualEntryForm tasks={taskOptions} projects={projectOptions} demands={demandOptions} action={addManualTimeAction} />
      </section>

      {/* 5. Histórico */}
      <section id="history" className="scroll-mt-24" aria-label="Apontamentos">
        <TimeHistory entries={historyEntries} deleteTimeEntryAction={deleteTimeEntryAction} />
      </section>
    </div>
  );
}
