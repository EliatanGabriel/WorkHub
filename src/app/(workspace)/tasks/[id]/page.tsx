import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getTaskById, listTaskDependencies, listTasks } from "@/modules/tasks/service";
import {
  addTaskChecklistAction,
  createSubtaskAction,
  createTaskDependencyAction,
  deleteTaskAction,
  deleteTaskChecklistAction,
  deleteTaskDependencyAction,
  setTaskStatusAction,
  toggleTaskChecklistAction,
} from "@/modules/tasks/actions";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { demandHref } from "@/lib/demands";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { TaskPlanningPanel } from "@/components/tasks/task-planning-panel";
import { formatDate } from "@/lib/dates";
import { RecurrencePanel } from "@/components/tasks/recurrence-panel";
import { getRecurrenceForTask, listOccurrences } from "@/modules/recurrence/service";
import { listWorkflowStages } from "@/modules/workflows/service";
import { setTaskWorkflowStageAction } from "@/modules/tasks/actions";
import { FormSelect } from "@/components/shared/form-select";

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getTaskById(id);
  if (!data) notFound();
  const { task, project, category, assignee, milestone, demand, checklists, subtasks } = data;
  const [dependencies, taskAttachments, taskOptions, recurrence, occurrences, globalStages, projectStages] = await Promise.all([
    listTaskDependencies({ taskId: task.id }),
    listAttachments("task", task.id),
    listTasks({ sort: "created_desc" }),
    getRecurrenceForTask(task.id),
    listOccurrences(task.id),
    listWorkflowStages({ entityType: "TASK" }).catch(() => []),
    task.projectId ? listWorkflowStages({ projectId: task.projectId, entityType: "TASK" }).catch(() => []) : Promise.resolve([]),
  ]);
  const workflowStages = projectStages.length ? projectStages : globalStages;
  const overdue = task.dueDate && new Date(task.dueDate).setHours(0,0,0,0) < new Date().setHours(0,0,0,0) && task.status !== "CONCLUIDA" && task.status !== "CANCELADA";
  const add = addTaskChecklistAction.bind(null, task.id);
  const del = deleteTaskAction.bind(null, task.id);
  const done = setTaskStatusAction.bind(null, task.id, "CONCLUIDA");
  const cancel = setTaskStatusAction.bind(null, task.id, "CANCELADA");
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2 flex-wrap"><h1 className="text-2xl font-semibold tracking-tight">{task.title}</h1><Badge variant="outline">{task.status}</Badge><Badge>{task.priority}</Badge>{overdue && <Badge variant="destructive">Atrasada</Badge>}</div><p className="text-sm text-muted-foreground">{category?.name ?? "Sem categoria"} · {project ? <Link href={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : "Sem projeto"} · Responsável: {assignee?.name ?? "—"} · Milestone: {milestone?.name ?? "—"} · Demanda: {demand ? <Link href={demandHref(demand)} className="hover:underline">{demand.title}</Link> : "—"}</p>{task.parentTaskId && <p className="text-xs text-muted-foreground">Subtarefa de <Link href={`/tasks/${task.parentTaskId}`} className="hover:underline">{task.parentTaskId}</Link></p>}</div>
        <div className="flex gap-2"><form action={done}><Button type="submit" variant="secondary">Concluir</Button></form><form action={cancel}><Button type="submit" variant="outline">Cancelar</Button></form><Button variant="outline" render={<Link href={`/tasks/${task.id}/edit`} />}><Pencil className="size-4" />Editar</Button><ConfirmDeleteForm action={del} title="Excluir tarefa?" itemLabel={task.title} variant="destructive" size="default" /></div></div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Detalhes</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
          <div><span className="text-muted-foreground">Tipo: </span>{task.type}</div>
          <div><span className="text-muted-foreground">Início: </span>{formatDate(task.startDate)}</div>
          <div><span className="text-muted-foreground">Prazo: </span>{formatDate(task.dueDate)} {task.dueTime ?? ""}</div>
          <div><span className="text-muted-foreground">Estimativa: </span>{task.estimatedMinutes ? `${task.estimatedMinutes} min` : "—"}</div>
          <div><span className="text-muted-foreground">Descrição: </span><div className="whitespace-pre-wrap">{task.description || "—"}</div></div>
          <div><span className="text-muted-foreground">Observações: </span><div className="whitespace-pre-wrap">{task.notes || "—"}</div></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Checklist</CardTitle></CardHeader><CardContent className="space-y-3">
          <form action={add} className="flex gap-2"><Input name="title" placeholder="Novo item" required /><Button type="submit" size="sm">Add</Button></form>
          {checklists.map((item) => { const toggle = toggleTaskChecklistAction.bind(null, task.id, item.id, !item.done); const rem = deleteTaskChecklistAction.bind(null, task.id, item.id); return (
            <div key={item.id} className="flex items-center gap-2 text-sm"><form action={toggle}><button type="submit" className={`size-4 rounded border ${item.done?"bg-primary":""}`} aria-label={`${item.done ? "Desmarcar" : "Marcar"} ${item.title}`} /></form><span className={item.done?"line-through text-muted-foreground flex-1":"flex-1"}>{item.title}</span><ConfirmDeleteForm action={rem} title="Remover item?" itemLabel={item.title} confirmLabel="Remover" variant="ghost" size="icon" ariaLabel={`Remover ${item.title}`} triggerLabel={<Trash2 className="size-3" />} /></div>
          ); })}
          {checklists.length === 0 && <p className="text-xs text-muted-foreground">Sem itens.</p>}
        </CardContent></Card>
      </div>
      <TaskPlanningPanel
        taskId={task.id}
        tasks={taskOptions.map(({ task: t }) => ({ id: t.id, title: t.title, status: t.status }))}
        dependencies={dependencies}
        subtasks={subtasks.map((s) => ({ id: s.task.id, title: s.task.title, status: s.task.status }))}
        createDependencyAction={createTaskDependencyAction}
        deleteDependencyAction={deleteTaskDependencyAction}
        createSubtaskAction={createSubtaskAction.bind(null, task.id)}
      />
      {workflowStages.length ? (
        <Card>
          <CardHeader><CardTitle>Etapa do workflow</CardTitle></CardHeader>
          <CardContent>
            <form action={setTaskWorkflowStageAction.bind(null, task.id)} className="flex flex-wrap items-end gap-2">
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Etapa atual</span>
                <FormSelect name="stageId" defaultValue={task.workflowStageId ?? ""} ariaLabel="Etapa do workflow" triggerClassName="h-9 w-56" options={[{ value: "", label: "Sem etapa" }, ...workflowStages.map(({ stage }) => ({ value: stage.id, label: stage.name }))]} />
              </div>
              <Button type="submit" size="sm" variant="secondary">Definir etapa</Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
      <RecurrencePanel taskId={task.id} rule={recurrence} occurrences={occurrences} />
      <AttachmentsPanel entityType="task" entityId={task.id} attachments={taskAttachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />
    </div>
  );
}
