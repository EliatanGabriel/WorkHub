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

function renderProgressBar(currentValue: number, targetValue: number, unit: string, isCompleted: boolean) {
  const progress = targetValue > 0 ? Math.min(100, Math.round((currentValue / targetValue) * 100)) : 0;
  const remaining = 100 - progress;
  return (
    <>
      <div className="mb-1.5 flex justify-between text-xs">
        <span className="text-muted-foreground">{currentValue} / {targetValue} {unit}</span>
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
    </>
  );
}

export default async function GoalsPage() {
  const [goals, projects] = await Promise.all([listGoals(), listProjects()]);
  const histories = await Promise.all(goals.map(({ goal }) => getGoalHistory(goal.id)));

  const total = goals.length;
  const completed = goals.filter(({ goal }) => goal.status === "COMPLETED").length;
  const active = goals.filter(({ goal }) => goal.status === "ACTIVE").length;
  const avgProgress = total > 0
    ? Math.round(
        goals.reduce((acc, { goal }) => {
          const p = goal.targetValue > 0 ? Math.min(100, (goal.currentValue / goal.targetValue) * 100) : 0;
          return acc + p;
        }, 0) / total
      )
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nova meta</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createGoalAction} className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <Input name="title" placeholder="Nome da meta" required aria-label="Nome da meta" className="lg:col-span-2" />
            <select name="type" aria-label="Tipo" defaultValue="PAGES" className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="PAGES">Páginas</option>
              <option value="BOOLEAN">Sim/Não</option>
            </select>
            <select name="scope" aria-label="Escopo" defaultValue="PERSONAL" className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="PERSONAL">Pessoal</option>
              <option value="PROJECT">Projeto</option>
            </select>
            <Input name="unit" placeholder="Unidade (ex: páginas)" defaultValue="páginas" aria-label="Unidade" />
            <Input name="targetValue" type="number" min={1} defaultValue={100} aria-label="Meta desejada" />
            <Input name="currentValue" type="number" min={0} defaultValue={0} aria-label="Progresso inicial" />
            <select name="projectId" aria-label="Projeto" defaultValue="" className="h-9 rounded-md border bg-background px-3 text-sm">
              <option value="">Sem projeto</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <Input name="startDate" type="date" aria-label="Data início" />
            <Input name="dueDate" type="date" aria-label="Prazo" />
            <Input name="description" placeholder="Descrição (opcional)" aria-label="Descrição" className="md:col-span-2 lg:col-span-3" />
            <Button type="submit">Criar meta</Button>
          </form>
        </CardContent>
      </Card>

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

      <div className="grid gap-4 lg:grid-cols-2">
        {goals.map(({ goal, project }, index) => {
          const isCompleted = goal.status === "COMPLETED";
          const history = histories[index] ?? [];
          return (
            <Card key={goal.id} className="card-glow">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="flex-1 truncate">{goal.title}</span>
                  {goal.type === "BOOLEAN" ? (
                    <Badge variant={isCompleted ? "default" : "outline"} className="text-xs">
                      {isCompleted ? "Concluída" : "Pendente"}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="text-[10px]">Páginas</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {goal.description && <p className="text-sm text-muted-foreground">{goal.description}</p>}
                <p className="text-xs text-muted-foreground">
                  {goal.scope === "PROJECT" ? `Projeto: ${project?.name ?? "—"}` : "Pessoal"}
                  {goal.dueDate ? ` · Prazo: ${formatDate(goal.dueDate)}` : ""}
                </p>

                {goal.type === "PAGES" ? (
                  renderProgressBar(goal.currentValue, goal.targetValue, goal.unit, isCompleted)
                ) : (
                  <div className="flex items-center gap-2">
                    <Badge variant={isCompleted ? "default" : "outline"} className="text-xs">
                      {isCompleted ? "Concluída" : "Pendente"}
                    </Badge>
                    <span className="text-sm text-muted-foreground">{isCompleted ? "Sim" : "Não"}</span>
                  </div>
                )}

                {goal.type === "PAGES" && !isCompleted && (
                  <form action={updateGoalProgressAction} className="flex gap-2">
                    <input type="hidden" name="goalId" value={goal.id} />
                    <Input name="value" type="number" min={0} max={goal.targetValue} defaultValue={goal.currentValue} aria-label="Valor atual" className="h-8 w-24" />
                    <Input name="note" placeholder="Nota (opcional)" className="h-8 flex-1" />
                    <Button type="submit" size="sm" className="h-8">Atualizar</Button>
                  </form>
                )}

                {goal.type === "BOOLEAN" && !isCompleted && (
                  <form action={updateGoalProgressAction}>
                    <input type="hidden" name="goalId" value={goal.id} />
                    <input type="hidden" name="value" value={1} />
                    <Button type="submit" size="sm" className="h-8">Marcar como concluída</Button>
                  </form>
                )}

                {history.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Última: {history[0].fromValue} → {history[0].toValue} · {formatDate(history[0].createdAt)}
                  </p>
                )}

                <details className="group">
                  <summary className="cursor-pointer text-xs text-muted-foreground hover:text-foreground transition-colors">
                    Editar meta
                  </summary>
                  <form action={updateGoalAction.bind(null, goal.id)} className="mt-2 grid grid-cols-2 gap-2">
                    <Input name="title" defaultValue={goal.title} aria-label="Título" className="col-span-2" />
                    <select name="type" aria-label="Tipo" defaultValue={goal.type} className="h-9 rounded-md border bg-background px-3 text-sm">
                      <option value="PAGES">Páginas</option>
                      <option value="BOOLEAN">Sim/Não</option>
                    </select>
                    <select name="scope" aria-label="Escopo" defaultValue={goal.scope} className="h-9 rounded-md border bg-background px-3 text-sm">
                      <option value="PERSONAL">Pessoal</option>
                      <option value="PROJECT">Projeto</option>
                    </select>
                    <Input name="targetValue" type="number" defaultValue={goal.targetValue} aria-label="Meta" />
                    <Input name="currentValue" type="number" defaultValue={goal.currentValue} aria-label="Atual" />
                    <Input name="unit" defaultValue={goal.unit} aria-label="Unidade" />
                    <select name="projectId" aria-label="Projeto" defaultValue={goal.projectId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm">
                      <option value="">Sem projeto</option>
                      {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                    <Input name="startDate" type="date" defaultValue={goal.startDate ? new Date(goal.startDate).toISOString().slice(0, 10) : ""} aria-label="Início" />
                    <Input name="dueDate" type="date" defaultValue={goal.dueDate ? new Date(goal.dueDate).toISOString().slice(0, 10) : ""} aria-label="Prazo" />
                    <Input name="description" defaultValue={goal.description ?? ""} aria-label="Descrição" className="col-span-2" />
                    <Button type="submit" size="sm" variant="secondary">Salvar</Button>
                    <Button type="submit" formAction={deleteGoalAction.bind(null, goal.id)} size="sm" variant="destructive">
                      Excluir
                    </Button>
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
