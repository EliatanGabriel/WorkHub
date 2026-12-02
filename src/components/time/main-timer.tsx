import { Clock, Pause, Play, Square, ChevronDown, Link2, Activity } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ElapsedTimer } from "./elapsed-timer";
import { fmtMinutes } from "./format";
import type {
  pauseTimerAction as PauseTimerAction,
  resumeTimerAction as ResumeTimerAction,
  stopTimerAction as StopTimerAction,
  startTimerAction as StartTimerAction,
} from "@/modules/time/actions";

type TaskOption = { id: string; title: string };
type ProjectOption = { id: string; name: string };
type TimerRow = {
  id: string;
  taskId: string | null;
  projectId: string | null;
  description: string | null;
  status: string;
  startedAt: Date;
  accumulatedMinutes: number;
};

const selectClass =
  "h-9 w-full rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

export function MainTimer({
  running,
  pausedTimers,
  tasks,
  projects,
  startTimerAction,
  pauseTimerAction,
  resumeTimerAction,
  stopTimerAction,
}: {
  running: TimerRow | null;
  pausedTimers: TimerRow[];
  tasks: TaskOption[];
  projects: ProjectOption[];
  startTimerAction: typeof StartTimerAction;
  pauseTimerAction: typeof PauseTimerAction;
  resumeTimerAction: typeof ResumeTimerAction;
  stopTimerAction: typeof StopTimerAction;
}) {
  const runningLink =
    (running && tasks.find((t) => t.id === running.taskId)?.title) ||
    (running && projects.find((p) => p.id === running.projectId)?.name) ||
    null;

  const state = running ? "running" : pausedTimers.length > 0 ? "paused" : "idle";

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Clock className="size-4" />
            </span>
            <CardTitle className="text-base">Cronômetro</CardTitle>
          </div>
          {state === "running" ? (
            <Badge variant="secondary" className="gap-1.5 bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20 dark:text-emerald-400">
              <span className="relative flex size-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/60" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-500" />
              </span>
              Em execução
            </Badge>
          ) : state === "paused" ? (
            <Badge variant="secondary" className="gap-1.5 bg-amber-500/10 text-amber-600 ring-1 ring-amber-500/20 dark:text-amber-400">
              <Pause className="size-3" /> Pausado
            </Badge>
          ) : (
            <Badge variant="outline" className="text-muted-foreground">Parado</Badge>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col gap-4">
        {/* RUNNING */}
        {running ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border/60 bg-muted/30 p-4">
            <div className="flex flex-col items-center gap-1 text-center">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Activity className="size-3.5 text-emerald-500" /> Tempo decorrido
              </span>
              <div className="text-4xl font-semibold tabular-nums tracking-tight text-foreground sm:text-5xl">
                <ElapsedTimer startedAt={running.startedAt} accumulatedMinutes={running.accumulatedMinutes} running />
              </div>
              {runningLink && (
                <span className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate rounded-md bg-background px-2 py-1 text-xs text-muted-foreground ring-1 ring-border/60">
                  <Link2 className="size-3 shrink-0" />
                  <span className="truncate">{runningLink}</span>
                </span>
              )}
              {running.description && <span className="text-xs text-muted-foreground line-clamp-1">{running.description}</span>}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <form action={pauseTimerAction.bind(null, running.id)}>
                <Button type="submit" variant="secondary" className="w-full">
                  <Pause className="size-4" /> Pausar
                </Button>
              </form>
              <form action={stopTimerAction.bind(null, running.id)}>
                <Button type="submit" className="w-full">
                  <Square className="size-4" /> Finalizar
                </Button>
              </form>
            </div>
          </div>
        ) : (
          /* STOPPED / IDLE */
          <form action={startTimerAction} className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Tarefa</span>
                <select name="taskId" aria-label="Tarefa" className={selectClass} defaultValue="">
                  <option value="">Sem tarefa</option>
                  {tasks.map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Projeto</span>
                <select name="projectId" aria-label="Projeto" className={selectClass} defaultValue="">
                  <option value="">Sem projeto</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Descrição</span>
              <Input name="description" placeholder="No que você está trabalhando?" />
            </label>
            <div className="mt-auto pt-1">
              <Button type="submit" size="lg" className="w-full">
                <Play className="size-4" /> Iniciar cronômetro
              </Button>
            </div>
          </form>
        )}

        {/* PAUSED TIMERS */}
        {pausedTimers.length > 0 && (
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <ChevronDown className="size-3.5" /> Pausados
            </p>
            <div className="space-y-1.5">
              {pausedTimers.map((t) => {
                const link =
                  tasks.find((x) => x.id === t.taskId)?.title || projects.find((x) => x.id === t.projectId)?.name || null;
                return (
                  <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-background px-3 py-2">
                    <Badge variant="secondary" className="gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <Pause className="size-3" /> Pausado
                    </Badge>
                    <span className="flex-1 truncate text-sm">
                      {link ?? t.description ?? `Cronômetro ${t.id.slice(0, 8)}`}
                      {t.description && link ? ` · ${t.description}` : ""}
                    </span>
                    <span className="text-xs tabular-nums text-muted-foreground">{fmtMinutes(t.accumulatedMinutes)}</span>
                    <form action={resumeTimerAction.bind(null, t.id)}>
                      <Button type="submit" size="sm" variant="outline"><Play className="size-3.5" /> Retomar</Button>
                    </form>
                    <form action={stopTimerAction.bind(null, t.id)}>
                      <Button type="submit" size="sm"><Square className="size-3.5" /> Finalizar</Button>
                    </form>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
