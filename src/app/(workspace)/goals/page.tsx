import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listProjects } from "@/modules/projects/service";
import { listGoals, getGoalHistory } from "@/modules/goals/service";
import { createGoalAction, deleteGoalAction, updateGoalAction, updateGoalProgressAction } from "@/modules/goals/actions";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { Target, TrendingUp, CheckCircle2, Clock } from "lucide-react";

export default async function GoalsPage() {
  const [goals, projects] = await Promise.all([listGoals(), listProjects()]);
  const histories = await Promise.all(goals.map(({ goal }) => getGoalHistory(goal.id)));

  // Resumo
  const total = goals.length;
  const completed = goals.filter(({ goal }) => goal.status === "COMPLETED").length;
  const active = goals.filter(({ goal }) => goal.status === "ACTIVE").length;
  const avgProgress = total > 0
    ? Math.round(goals.reduce((acc, { goal }) => {
        const p = goal.targetValue > 0 ? Math.min(100, (goal.currentValue / goal.targetValue) * 100) : 0;
        return acc + p;
      }, 0) / total)
    : 0;
  const remaining = 100 - avgProgress;

  return (
    <div className="space-y-6">
      <TutorialHint
        id="goals"
        title="Como usar Metas"
        steps={[
          { title: "Criar meta", description: "Defina título e valor alvo. Os demais campos são opcionais." },
          { title: "Acompanhar progresso", description: "Atualize o progresso conforme avança." },
          { title: "Gerenciar", description: "Exclua metas concluídas ou arquive." },
        ]}
      />
      <div>
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Target className="size-6 text-primary" />
          Metas
        </h1>
        <p className="text-sm text-muted-foreground">Acompanhe objetivos pessoais e de projeto.</p>
      </div>

      {/* Resumo */}
      {total > 0 && (
        <div className="grid gap-3 sm:grid-cols-4">
          <Card className="card-glow">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2">
                <Target className="size-4 text-primary" />
                <span className="text-xs text-muted-foreground">Total</span>
              </div>
              <p className="text-2xl font-bold mt-1">{total}</p>
            </CardContent>
          </Card>
          <Card className="card-glow">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="size-4 text-emerald-500" />
                <span className="text-xs text-muted-foreground">Concluídas</span>
              </div>
              <p className="text-2xl font-bold mt-1 text-emerald-500">{completed}</p>
            </CardContent>
          </Card>
          <Card className="card-glow">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-amber-500" />
                <span className="text-xs text-muted-foreground">Em andamento</span>
              </div>
              <p className="text-2xl font-bold mt-1 text-amber-500">{active}</p>
            </CardContent>
          </Card>
          <Card className="card-glow">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="size-4 text-primary" />
                <span className="text-xs text-muted-foreground">Progresso médio</span>
              </div>
              <p className="text-2xl font-bold mt-1">{avgProgress}%</p>
              <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${avgProgress}%` }} />
              </div>
              <p className="text-[10px] text-muted-foreground mt-1">{remaining}% restante</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Criar meta - simplificado */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Nova meta</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createGoalAction} className="grid gap-3 md:grid-cols-4">
            <Input name="title" placeholder="Título da meta" required className="md:col-span-2" />
            <select name="type" aria-label="Tipo de meta" className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="NUMERIC">Numérica (ex: 10 livros)</option>
              <option value="PAGES">Páginas (ex: 500 páginas)</option>
              <option value="BOOLEAN">Sim/Não (ex: terminar projeto)</option>
              <option value="PERCENTAGE">Percentual (ex: 100%)</option>
            </select>
            <Input name="targetValue" type="number" min={1} defaultValue={100} placeholder="Meta" aria-label="Valor alvo" />
            <div className="md:col-span-4 flex gap-2 flex-wrap">
              <Input name="unit" defaultValue="%" placeholder="Unidade" aria-label="Unidade" className="w-24" />
              <select name="scope" aria-label="Escopo" className="h-9 rounded-md border bg-background px-3 text-sm">
                <option value="PERSONAL">Pessoal</option>
                <option value="PROJECT">Projeto</option>
              </select>
              <select name="projectId" aria-label="Projeto" className="h-9 rounded-md border bg-background px-3 text-sm">
                <option value="">Sem projeto</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <Input name="startDate" type="date" aria-label="Início" className="flex-1" />
              <Input name="dueDate" type="date" aria-label="Prazo" className="flex-1" />
              <Button type="submit" className="shrink-0">Criar meta</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Lista de metas */}
      <div className="grid gap-4 lg:grid-cols-2">
        {goals.map(({ goal, project }, index) => {
          const progress = goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;
          const remaining = 100 - progress;
          const update = updateGoalAction.bind(null, goal.id);
          const isCompleted = goal.status === "COMPLETED";
          return (
            <Card key={goal.id} className="card-glow">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="flex-1 truncate">{goal.title}</span>
                  <Badge variant="outline" className="text-[10px]">{goal.type === "PAGES" ? "Páginas" : goal.type === "BOOLEAN" ? "Sim/Não" : goal.type === "PERCENTAGE" ? "Percentual" : "Numérica"}</Badge>
                  <Badge variant={isCompleted ? "default" : goal.status === "ARCHIVED" ? "outline" : "secondary"} className="text-xs">
                    {isCompleted ? "Concluída" : goal.status === "ARCHIVED" ? "Arquivada" : "Em andamento"}
                  </Badge>
                </CardTitle>
                <p className="text-xs text-muted-foreground">
                  {project?.name ?? "Pessoal"} · {goal.startDate ? `Início: ${formatDate(goal.startDate)} · ` : ""}Prazo: {formatDate(goal.dueDate)}
                </p>
              </CardHeader>
              <CardContent className="space-y-3">
                {goal.description && <p className="text-sm text-muted-foreground">{goal.description}</p>}

                {/* Progress bar */}
                <div>
                  <div className="mb-1.5 flex justify-between text-xs">
                    <span className="text-muted-foreground">{goal.currentValue} / {goal.targetValue} {goal.unit}</span>
                    <span className="font-semibold">{progress}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${isCompleted ? "bg-emerald-500" : "bg-primary"}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
                    <span>{progress}% concluído</span>
                    <span>{remaining}% restante</span>
                  </div>
                </div>

                {/* Update progress */}
                {!isCompleted && (
                  <form action={updateGoalProgressAction} className="flex gap-2">
                    <input type="hidden" name="goalId" value={goal.id} />
                    <Input name="value" type="number" min={0} defaultValue={goal.currentValue} aria-label="Valor atual" className="h-8 w-20" />
                    <Input name="note" placeholder="Nota (opcional)" className="h-8 flex-1" />
                    <Button type="submit" size="sm" className="h-8">Atualizar</Button>
                  </form>
                )}

                {histories[index].length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Última: {histories[index][0].fromValue} → {histories[index][0].toValue} · {formatDate(histories[index][0].createdAt)}
                  </p>
                )}

                {/* Edit/Delete */}
                <details className="group">
                  <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground transition-colors">
                    Editar meta
                  </summary>
                  <form action={update} className="mt-2 grid grid-cols-2 gap-2">
                    <Input name="title" defaultValue={goal.title} aria-label="Título" className="col-span-2" />
                    <select name="type" aria-label="Tipo" defaultValue={goal.type} className="h-9 rounded-md border bg-background px-3 text-sm">
                      <option value="NUMERIC">Numérica</option>
                      <option value="PAGES">Páginas</option>
                      <option value="BOOLEAN">Sim/Não</option>
                      <option value="PERCENTAGE">Percentual</option>
                    </select>
                    <Input name="targetValue" type="number" defaultValue={goal.targetValue} aria-label="Meta" />
                    <Input name="unit" defaultValue={goal.unit} aria-label="Unidade" />
                    <Input name="startDate" type="date" defaultValue={goal.startDate ? new Date(goal.startDate).toISOString().slice(0, 10) : ""} aria-label="Início" />
                    <Input name="dueDate" type="date" defaultValue={goal.dueDate ? new Date(goal.dueDate).toISOString().slice(0, 10) : ""} aria-label="Prazo" />
                    <Button type="submit" size="sm" variant="secondary">Salvar</Button>
                    <Button type="submit" formAction={deleteGoalAction.bind(null, goal.id)} size="sm" variant="destructive">Excluir</Button>
                  </form>
                </details>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {goals.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <Target className="size-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-sm text-muted-foreground">Nenhuma meta cadastrada.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Crie sua primeira meta acima.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}