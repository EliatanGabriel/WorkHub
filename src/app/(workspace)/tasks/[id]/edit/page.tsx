import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TaskForm } from "@/components/tasks/task-form";
import { getTaskById } from "@/modules/tasks/service";
import { updateTaskAction } from "@/modules/tasks/actions";
import { listMilestones, listProjects } from "@/modules/projects/service";
import { listDemands } from "@/modules/demands/service";
import { listUsers } from "@/modules/users/service";
import { listTasks } from "@/modules/tasks/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";

export default async function EditTaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureDefaultCategories();
  const [data, projects, categories, users, milestones, demands, parentTasks] = await Promise.all([
    getTaskById(id),
    listProjects(),
    listCategories(),
    listUsers(),
    listMilestones(),
    listDemands(),
    listTasks({ parentTaskId: "__root__", sort: "created_desc" }),
  ]);
  if (!data) notFound();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Editar tarefa</h1><p className="text-sm text-muted-foreground">Ajuste os campos abaixo e salve.</p></div>
      <Card>
        <CardHeader><CardTitle>{data.task.title}</CardTitle><CardDescription>Início, prazo e horário aparecem no calendário.</CardDescription></CardHeader>
        <CardContent><TaskForm action={updateTaskAction.bind(null, id)} projects={projects.map(p=>({id:p.id,name:p.name}))} categories={categories.map(c=>({id:c.id,name:c.name}))} users={users} milestones={milestones} demands={demands.map(({demand})=>({id:demand.id,title:demand.title}))} parentTasks={parentTasks.filter(({task})=>task.id!==id).map(({task})=>({id:task.id,name:task.title}))} defaultValues={data.task} submitLabel="Salvar" /></CardContent>
      </Card>
    </div>
  );
}
