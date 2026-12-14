"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete";
import { FormSelect } from "@/components/shared/form-select";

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
            <FormSelect name="fromTaskId" defaultValue={taskId} ariaLabel="Tarefa origem" triggerClassName="h-9" options={tasks.map((t) => ({ value: t.id, label: t.title }))} />
            <FormSelect name="toTaskId" defaultValue="" required ariaLabel="Tarefa destino" triggerClassName="h-9" options={[{ value: "", label: "Selecione a tarefa destino" }, ...tasks.map((t) => ({ value: t.id, label: t.title }))]} />
            <FormSelect name="type" defaultValue="FINISH_TO_START" ariaLabel="Tipo de dependência" triggerClassName="h-9" options={[{ value: "FINISH_TO_START", label: "Finish to start" }, { value: "START_TO_START", label: "Start to start" }, { value: "FINISH_TO_FINISH", label: "Finish to finish" }, { value: "START_TO_FINISH", label: "Start to finish" }]} />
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
            <FormSelect name="priority" defaultValue="MEDIA" ariaLabel="Prioridade da subtarefa" triggerClassName="h-9" options={[{ value: "BAIXA", label: "Baixa" }, { value: "MEDIA", label: "Média" }, { value: "ALTA", label: "Alta" }, { value: "CRITICA", label: "Crítica" }]} />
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
