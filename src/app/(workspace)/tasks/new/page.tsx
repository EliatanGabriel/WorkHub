import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TaskForm } from "@/components/tasks/task-form";
import { createTaskAction } from "@/modules/tasks/actions";
import { listMilestones, listProjects } from "@/modules/projects/service";
import { listDemands } from "@/modules/demands/service";
import { listUsers } from "@/modules/users/service";
import { listTasks } from "@/modules/tasks/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";

export default async function NewTaskPage() {
  await ensureDefaultCategories();
  const [projects, categories, users, milestones, demands, parentTasks] = await Promise.all([
    listProjects(),
    listCategories(),
    listUsers(),
    listMilestones(),
    listDemands(),
    listTasks({ parentTaskId: "__root__", sort: "created_desc" }),
  ]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Nova tarefa</h1><p className="text-sm text-muted-foreground">Planeje o que fazer e quando fazer.</p></div>
      <Card>
        <CardHeader><CardTitle>Dados da tarefa</CardTitle><CardDescription>Início, prazo e horário aparecem no calendário.</CardDescription></CardHeader>
        <CardContent><TaskForm action={createTaskAction} projects={projects.map(p=>({id:p.id,name:p.name}))} categories={categories.map(c=>({id:c.id,name:c.name}))} users={users} milestones={milestones} demands={demands.map(({demand})=>({id:demand.id,title:demand.title}))} parentTasks={parentTasks.map(({task})=>({id:task.id,name:task.title}))} submitLabel="Criar tarefa" /></CardContent>
      </Card>
    </div>
  );
}
