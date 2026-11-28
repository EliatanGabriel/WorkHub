import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getTaskById } from "@/modules/tasks/service";
import { addTaskChecklistAction, deleteTaskAction, deleteTaskChecklistAction, setTaskStatusAction, toggleTaskChecklistAction } from "@/modules/tasks/actions";
import { formatDate } from "@/lib/dates";

export default async function TaskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getTaskById(id);
  if (!data) notFound();
  const { task, project, category, checklists } = data;
  const overdue = task.dueDate && new Date(task.dueDate).setHours(0,0,0,0) < new Date().setHours(0,0,0,0) && task.status !== "CONCLUIDA" && task.status !== "CANCELADA";
  const add = addTaskChecklistAction.bind(null, task.id);
  const del = deleteTaskAction.bind(null, task.id);
  const done = setTaskStatusAction.bind(null, task.id, "CONCLUIDA");
  const cancel = setTaskStatusAction.bind(null, task.id, "CANCELADA");
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2 flex-wrap"><h1 className="text-2xl font-semibold tracking-tight">{task.title}</h1><Badge variant="outline">{task.status}</Badge><Badge>{task.priority}</Badge>{overdue && <Badge variant="destructive">Atrasada</Badge>}</div><p className="text-sm text-muted-foreground">{category?.name ?? "Sem categoria"} · {project ? <Link href={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : "Sem projeto"}</p></div>
        <div className="flex gap-2"><form action={done}><Button type="submit" variant="secondary">Concluir</Button></form><form action={cancel}><Button type="submit" variant="outline">Cancelar</Button></form><Button variant="outline" render={<Link href={`/tasks/${task.id}/edit`} />}><Pencil className="size-4" />Editar</Button><form action={del}><Button type="submit" variant="destructive"><Trash2 className="size-4" />Excluir</Button></form></div></div>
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
            <div key={item.id} className="flex items-center gap-2 text-sm"><form action={toggle}><button type="submit" className={`size-4 rounded border ${item.done?"bg-primary":""}`} aria-label="toggle" /></form><span className={item.done?"line-through text-muted-foreground flex-1":"flex-1"}>{item.title}</span><form action={rem}><Button type="submit" variant="ghost" size="icon"><Trash2 className="size-3" /></Button></form></div>
          ); })}
          {checklists.length === 0 && <p className="text-xs text-muted-foreground">Sem itens.</p>}
        </CardContent></Card>
      </div>
    </div>
  );
}
