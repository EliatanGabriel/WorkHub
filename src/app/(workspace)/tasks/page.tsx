import { CheckSquare } from "lucide-react";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { listDemands } from "@/modules/demands/service";
import { listMilestones, listProjects } from "@/modules/projects/service";
import { listTasks } from "@/modules/tasks/service";
import { listUsers } from "@/modules/users/service";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { TasksClient, type TaskItem } from "./tasks-client";

function isOverdue(due: Date | null, status: string) {
  if (!due) return false;
  if (status === "CONCLUIDA" || status === "CANCELADA") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDay = new Date(due);
  dueDay.setHours(0, 0, 0, 0);
  return dueDay.getTime() < today.getTime();
}

function isToday(due: Date | null) {
  if (!due) return false;
  const now = new Date();
  return due.getFullYear() === now.getFullYear() && due.getMonth() === now.getMonth() && due.getDate() === now.getDate();
}

export default async function TasksPage() {
  await ensureDefaultCategories();
  const [rows, categories, projects, users, milestones, demands] = await Promise.all([
    listTasks({ sort: "created_desc" }),
    listCategories(),
    listProjects(),
    listUsers(),
    listMilestones(),
    listDemands(),
  ]);

  const tasks: TaskItem[] = rows.map(({ task, project, category, assignee }) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    type: task.type,
    dueDate: task.dueDate ? task.dueDate.toISOString() : null,
    dueTime: task.dueTime,
    categoryId: task.categoryId,
    categoryName: category?.name ?? null,
    categoryColor: category?.color ?? null,
    projectId: task.projectId,
    projectName: project?.name ?? null,
    assigneeId: task.assigneeId,
    assigneeName: assignee?.name ?? null,
    milestoneId: task.milestoneId,
    demandId: task.demandId,
    parentTaskId: task.parentTaskId,
    estimatedMinutes: task.estimatedMinutes,
    createdAt: task.createdAt.toISOString(),
    isOverdue: isOverdue(task.dueDate, task.status),
    isToday: isToday(task.dueDate),
  }));

  return (
    <div className="space-y-6">
      <TutorialHint
        id="tasks"
        title="Como usar Tarefas"
        steps={[
          { title: "Crie rápido", description: "Use 'Nova tarefa' para adicionar o essencial: título, prioridade e prazo." },
          { title: "Organize", description: "Filtre por status, prioridade, categoria ou busque pelo título." },
          { title: "Acompanhe", description: "Conclua com um clique e veja seu progresso no resumo." },
        ]}
      />
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <CheckSquare className="size-6 text-primary" />
          Tarefas
        </h1>
        <p className="text-sm text-muted-foreground">Seu painel de produtividade para organizar o que importa.</p>
      </div>

      <TasksClient
        tasks={tasks}
        categories={categories.filter((c) => !c.archivedAt).map((c: any) => ({ id: String(c.id), name: String(c.name), color: String(c.color ?? "#94a3b8") }))}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        users={users.map((u) => ({ id: u.id, name: u.name }))}
        milestones={milestones.map((m) => ({ id: m.id, name: m.name }))}
        demands={demands.map(({ demand }) => ({ id: demand.id, title: demand.title }))}
      />
    </div>
  );
}
