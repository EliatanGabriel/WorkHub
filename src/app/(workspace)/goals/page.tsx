import { Target } from "lucide-react";
import { listProjects } from "@/modules/projects/service";
import { listGoals, getGoalHistory } from "@/modules/goals/service";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { GoalsClient, type GoalItem } from "./goals-client";

function isOverdue(due: Date | null, status: string) {
  if (!due || status === "COMPLETED") return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const dueDay = new Date(due);
  dueDay.setHours(0, 0, 0, 0);
  return dueDay.getTime() < today.getTime();
}

export default async function GoalsPage() {
  const [rows, projects] = await Promise.all([listGoals(), listProjects()]);
  const histories = await Promise.all(rows.map(({ goal }) => getGoalHistory(goal.id)));

  const goals: GoalItem[] = rows.map(({ goal, project }, i) => {
    const overdue = isOverdue(goal.dueDate, goal.status);
    return {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      type: goal.type,
      scope: goal.scope,
      projectId: goal.projectId,
      projectName: project?.name ?? null,
      category: goal.category || "Geral",
      unit: goal.unit,
      targetValue: goal.targetValue,
      currentValue: goal.currentValue,
      startDate: goal.startDate ? goal.startDate.toISOString() : null,
      dueDate: goal.dueDate ? goal.dueDate.toISOString() : null,
      status: goal.status,
      completedAt: goal.completedAt ? goal.completedAt.toISOString() : null,
      isOverdue: overdue,
      history: (histories[i] ?? []).map((h) => ({
        id: h.id,
        fromValue: h.fromValue,
        toValue: h.toValue,
        note: h.note,
        createdAt: h.createdAt.toISOString(),
      })),
    };
  });

  const categories = Array.from(new Set(goals.map((g) => g.category).filter(Boolean))).sort((a, b) => a.localeCompare(b));

  return (
    <div className="space-y-6">
      <TutorialHint
        id="goals"
        title="Como usar Metas"
        steps={[
          { title: "Crie uma meta", description: "Defina objetivo, prazo e valor mensurável em poucos campos." },
          { title: "Atualize o progresso", description: "Use a atualização rápida no card para manter o avanço em dia." },
          { title: "Acompanhe o resumo", description: "Veja total, concluídas, em andamento e percentual geral." },
        ]}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Target className="size-6 text-primary" />
            Metas
          </h1>
          <p className="text-sm text-muted-foreground">Defina objetivos claros, acompanhe o progresso e celebre conquistas.</p>
        </div>
      </div>

      <GoalsClient goals={goals} projects={projects.map((p) => ({ id: p.id, name: p.name }))} categories={categories} />
    </div>
  );
}
