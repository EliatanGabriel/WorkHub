"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete";

type TaskOpt = { id: string; title: string; status?: string };
type JoinedTask = { id: string | null; title: string | null; status: string | null } | null;
type Dependency = {
  dependency: { id: string; type: string; lagDays: number };
  fromTask: JoinedTask;
  toTask: JoinedTask;
};

export function TaskPlanningPanel({ taskId, tasks, dependencies, subtasks, createDependencyAction, deleteDependencyAction, createSubtaskAction }: {
  taskId: string;
  tasks: TaskOpt[];
  dependencies: Dependency[];
  subtasks: TaskOpt[];
  createDependencyAction: (fd: FormData) => Promise<void>;
  deleteDependencyAction: (id: string, taskId: string) => Promise<void>;
  createSubtaskAction: (fd: FormData) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(task: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try { await task(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar."); }
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Dependências</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <form action={(fd) => run(() => createDependencyAction(fd))} className="grid gap-2 sm:grid-cols-2">
            <select name="fromTaskId" defaultValue={taskId} aria-label="Tarefa origem" className="h-9 rounded-md border bg-background px-3 text-sm">
              {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <select name="toTaskId" defaultValue="" required aria-label="Tarefa destino" className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="">Selecione a tarefa destino</option>
              {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
            <select name="type" defaultValue="FINISH_TO_START" aria-label="Tipo de dependência" className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="FINISH_TO_START">Finish to start</option>
              <option value="START_TO_START">Start to start</option>
              <option value="FINISH_TO_FINISH">Finish to finish</option>
              <option value="START_TO_FINISH">Start to finish</option>
            </select>
            <Input name="lagDays" type="number" defaultValue={0} aria-label="Atraso em dias" />
            <Button type="submit" size="sm" disabled={pending}>Adicionar dependência</Button>
          </form>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="space-y-2 text-sm">
            {dependencies.map(({ dependency, fromTask, toTask }) => (
              <div key={dependency.id} className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2">
                <span className="flex-1">
                  {fromTask?.id ? <Link href={`/tasks/${fromTask.id}`} className="hover:underline">{fromTask.title ?? "—"}</Link> : "—"}
                  {" → "}
                  {toTask?.id ? <Link href={`/tasks/${toTask.id}`} className="hover:underline">{toTask.title ?? "—"}</Link> : "—"}
                  <span className="ml-2 text-xs text-muted-foreground">{dependency.type}{dependency.lagDays ? ` (${dependency.lagDays}d)` : ""}</span>
                </span>
                <ConfirmDeleteButton title="Remover dependência?" description="A relação de dependência será removida." confirmLabel="Remover" variant="ghost" size="sm" disabled={pending} onConfirm={() => run(() => deleteDependencyAction(dependency.id, taskId))}>Remover</ConfirmDeleteButton>
              </div>
            ))}
            {dependencies.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma dependência.</p>}
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Subtarefas</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <form action={(fd) => run(() => createSubtaskAction(fd))} className="flex gap-2">
            <Input name="title" placeholder="Título da subtarefa" required aria-label="Título da subtarefa" />
            <select name="priority" defaultValue="MEDIA" aria-label="Prioridade da subtarefa" className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="BAIXA">Baixa</option><option value="MEDIA">Média</option><option value="ALTA">Alta</option><option value="CRITICA">Crítica</option>
            </select>
            <Button type="submit" size="sm" disabled={pending}>Criar</Button>
          </form>
          <div className="space-y-2 text-sm">
            {subtasks.map((s) => (
              <div key={s.id} className="flex items-center gap-2 rounded-md border px-3 py-2">
                <Link href={`/tasks/${s.id}`} className="flex-1 hover:underline">{s.title}</Link>
                <span className="text-xs text-muted-foreground">{s.status ?? "—"}</span>
              </div>
            ))}
            {subtasks.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma subtarefa.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
