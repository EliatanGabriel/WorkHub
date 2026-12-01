"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { listProjects } from "@/modules/projects/service";
import { useState, useEffect, useCallback } from "react";
import { listGoals, createGoal, deleteGoal, updateGoal, updateGoalProgress, getGoalHistory } from "@/modules/goals/service";
import { createGoalAction, deleteGoalAction, updateGoalAction, updateGoalProgressAction } from "@/modules/goals/actions";
import { formatDate } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { Target, TrendingUp, CheckCircle2, Clock, Plus, X } from "lucide-react";
import type { Goal } from "@/lib/db/schema";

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

function renderBooleanStatus(type: string, isCompleted: boolean) {
  return (
    <div className="flex items-center gap-2">
      <Badge
        variant={isCompleted ? "default" : "outline"}
        className="text-xs"
      >
        {isCompleted ? "Concluída" : "Pendente"}
      </Badge>
      <span className="text-sm text-muted-foreground">{type === "BOOLEAN" ? (isCompleted ? "Sim" : "Não") : ""}</span>
    </div>
  );
}

export default function GoalsPage() {
  const [state, setState] = useState<{
    goals: Array<{ goal: Goal; project: NonNullable<NonNullable<Goal["projectId"]> extends never ? never : Goal["projectId"]> | null }>;
    projects: Array<{ id: string; name: string; description: string | null; identifier: string; category: string | null; status: "active" | "paused" | "completed" | "archived"; technologies: string[]; repositoryUrl: string | null; ... }>;
    histories: Array<{ id: string; goalId: string; fromValue: number; toValue: number; note: string | null; createdAt: Date }[]>;
    loading: boolean;
  }>({
    goals: [],
    projects: [],
    histories: [],
    loading: true,
  });

  // Fetch data on mount
  useEffect(() => {
    async function loadData() {
      try {
        const [goalsData, projectsData] = await Promise.all([listGoals(), listProjects()]);
        // goalsData is array of { goal: Goal, project: Project | null }
        setState(prev => ({
          ...prev,
          goals: goalsData.map(({ goal, project }) => ({
            goal,
            project: project || null,
          })),
          projects: projectsData,
          loading: false,
        }));
        // Then fetch histories
        const historiesPromise = goalsData.map(({ goal }) => getGoalHistory(goal.id));
        const historiesData = await Promise.all(historiesPromise);
        setState(prev => ({
          ...prev,
          histories: historiesData,
        }));
      } catch (error) {
        console.error("Failed to load goals:", error);
        setState(prev => ({ ...prev, loading: false }));
      }
    }

    loadData();
  }, []);

  const { goals, projects, histories, loading } = state;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Target className="size-6 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Carregando metas...</p>
      </div>
    );
  }

  // Resumo
  const total = goals.length;
  const completed = goals.filter(({ goal }) => goal.status === "COMPLETED").length;
  const active = goals.filter(({ goal }) => goal.status === "ACTIVE").length;
  const avgProgress = total > 0
    ? Math.round(
        goals.reduce(
          (acc, { goal }) => {
            const p = goal.targetValue > 0 ? Math.min(100, (goal.currentValue / goal.targetValue) * 100) : 0;
            return acc + p;
          },
          0
        ) / total
      )
    : 0;
  const remaining = 100 - avgProgress;

  // Modal state
  const [open, setOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(true);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formType, setFormType] = useState<"PAGES" | "BOOLEAN">("PAGES");
  const [formScope, setFormScope] = useState<"PERSONAL" | "PROJECT">("PERSONAL");
  const [formUnit, setFormUnit] = useState("");
  const [formTargetValue, setFormTargetValue] = useState(100);
  const [formCurrentValue, setFormCurrentValue] = useState(0);
  const [formStartDate, setFormStartDate] = useState("");
  const [formDueDate, setFormDueDate] = useState("");
  const [editGoalId, setEditGoalId] = useState<string | null>(null);
  const [editType, setEditType] = useState<"PAGES" | "BOOLEAN">("PAGES");
  const [editUnit, setEditUnit] = useState("");
  const [editTargetValue, setEditTargetValue] = useState(100);
  const [editCurrentValue, setEditCurrentValue] = useState(0);
  const [editStartDate, setEditStartDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const handleOpen = useCallback(() => setOpen(true), []);
  const handleClose = useCallback(() => {
    setOpen(false);
    setIsCreating(true);
    setFormTitle("");
    setFormDescription("");
    setFormType("PAGES");
    setFormScope("PERSONAL");
    setFormUnit("");
    setFormTargetValue(100);
    setFormCurrentValue(0);
    setFormStartDate("");
    setFormDueDate("");
    setEditGoalId(null);
    setEditType("PAGES");
    setEditUnit("");
    setEditTargetValue(100);
    setEditCurrentValue(0);
    setEditStartDate("");
    setEditDueDate("");
    setShowDeleteConfirm(false);
    setDeleteTargetId(null);
  }, []);

  const handleCreate = async () => {
    const fd = new FormData();
    fd.append("title", formTitle);
    fd.append("description", formDescription);
    fd.append("type", formType);
    fd.append("scope", formScope);
    fd.append("unit", formUnit);
    fd.append("targetValue", String(formTargetValue));
    fd.append("currentValue", String(formCurrentValue));
    fd.append("startDate", formStartDate);
    fd.append("dueDate", formDueDate);
    await createGoalAction(fd);
    handleClose();
    // Refresh data
    const [goalsData] = await listGoals();
    setState(prev => ({
      ...prev,
      goals: goalsData.map(({ goal, project }) => ({
        goal,
        project: project || null,
      })),
    }));
    const historiesPromise = goalsData.map(({ goal }) => getGoalHistory(goal.id));
    setState(prev => ({
      ...prev,
      histories: await Promise.all(historiesPromise),
    }));
  };

  const handleEdit = async () => {
    if (editGoalId) {
      const fd = new FormData();
      fd.append("title", formTitle);
      fd.append("description", formDescription);
      fd.append("type", editType);
      fd.append("scope", formScope);
      fd.append("unit", editUnit);
      fd.append("targetValue", String(editTargetValue));
      fd.append("currentValue", String(editCurrentValue));
      fd.append("startDate", editStartDate);
      fd.append("dueDate", editDueDate);
      await updateGoalAction(editGoalId, fd);
      handleClose();
      // Refresh data
      const [goalsData] = await listGoals();
      setState(prev => ({
        ...prev,
        goals: goalsData.map(({ goal, project }) => ({
          goal,
          project: project || null,
        })),
      }));
      const historiesPromise = goalsData.map(({ goal }) => getGoalHistory(goal.id));
      setState(prev => ({
        ...prev,
        histories: await Promise.all(historiesPromise),
      }));
    }
  };

  const handleDelete = async () => {
    if (deleteTargetId) {
      await deleteGoalAction(deleteTargetId);
      handleClose();
    }
    setShowDeleteConfirm(false);
  };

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

      {/* Botão + Nova meta */}
      <Button
        variant="outline"
        size="icon"
        onClick={handleOpen}
        aria-label="Criar nova meta"
        className="hidden h-8 w-8 flex items-center justify-center rounded-md border border-border/50 hover:bg-muted hover:text-foreground transition-colors lg:flex"
        data-testid="nova-meta-btn"
      >
        <Plus className="size-4" />
      </Button>

      {/* Modal de criar/editar meta */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={handleClose} />
          <div className="relative w-full max-w-md rounded-t-2xl sm:rounded-2xl border border-border/50 bg-popover shadow-2xl overflow-hidden animate-in fade-in-0 slide-in-from-bottom-4 sm:zoom-in-95">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-border/50 px-5 py-4">
              <div>
                <h3 className="font-semibold text-base">{isCreating ? "Nova meta" : "Editar meta"}</h3>
                {!isCreating && <p className="text-xs text-muted-foreground">Editando existente</p>}
              </div>
              <button onClick={handleClose} className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                <X className="size-4" />
              </button>
            </div>

            {/* Content */}
            <div className="p-5">
              {!isCreating && (
                <p className="mb-3 text-sm text-muted-foreground">Meta ID: {editGoalId}</p>
              )}

              <form className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Nome da meta</label>
                  <Input
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="Ex: Ler 300 páginas"
                    required
                    className="mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-sm font-medium">Tipo</label>
                    <Select>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder={isCreating ? "Selecione o tipo" : formType} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PAGES">Páginas</SelectItem>
                        <SelectItem value="BOOLEAN">Sim/Não</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium">Escopo</label>
                    <Select>
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Selecione o escopo" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PERSONAL">Pessoal</SelectItem>
                        <SelectItem value="PROJECT">Projeto</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {formType === "PAGES" ? (
                  <div>
                    <label className="text-sm font-medium">Unidade</label>
                    <Input
                      value={formUnit}
                      onChange={(e) => setFormUnit(e.target.value)}
                      placeholder="páginas"
                      className="mt-1"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">N/A - meta Sim/Não</span>
                )}

                {formType === "PAGES" ? (
                  <div>
                    <label className="text-sm font-medium">Meta desejada</label>
                    <Input
                      type="number"
                      value={String(formTargetValue)}
                      onChange={(e) => setFormTargetValue(Math.max(1, Number(e.targetValue)))}
                      min="1"
                      className="mt-1 flex-1"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">N/A - meta Sim/Não</span>
                )}

                {formType === "PAGES" ? (
                  <div>
                    <label className="text-sm font-medium">Progresso inicial</label>
                    <Input
                      type="number"
                      value={String(formCurrentValue)}
                      onChange={(e) => {
                        const val = Math.max(0, Math.min(formTargetValue || 100, Number(e.targetValue)));
                        setFormCurrentValue(val);
                      }}
                      min="0"
                      className="mt-1 flex-1"
                    />
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    Status: {formCurrentValue === 1 ? "Concluída" : "Pendente"}
                  </span>
                )}

                <div className="flex gap-2 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setFormType(formType === "PAGES" ? "BOOLEAN" : "PAGES")}
                    disabled={false}
                  >
                    {formType === "PAGES" ? "Tipo Sim/Não" : "Tipo Páginas"}
                  </Button>
                  <Button type="submit" size="sm" disabled={false}>
                    {isCreating ? "Criar meta" : "Salvar alterações"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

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

      {/* Lista de metas */}
      <div className="grid gap-4 lg:grid-cols-2">
        {goals.map(({ goal, project }, index) => {
          const progress = goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;
          const isCompleted = goal.status === "COMPLETED";
          const history = histories[index];

          return (
            <Card key={goal.id} className="card-glow">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <span className="flex-1 truncate">{goal.title}</span>
                  {goal.type === "PAGES" ? (
                    <Badge variant="outline" className="text-[10px]">Páginas</Badge>
                  ) : (
                    <Badge
                      variant={isCompleted ? "default" : "outline"}
                      className="text-xs"
                    >
                      {isCompleted ? "Concluída" : "Pendente"}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {goal.description && <p className="text-sm text-muted-foreground">{goal.description}</p>}

                {goal.type === "PAGES" ? (
                  renderProgressBar(goal.currentValue, goal.targetValue, goal.unit, isCompleted)
                ) : (
                  renderBooleanStatus(goal.type, isCompleted)
                )}

                {goal.type === "PAGES" && !isCompleted && (
                  <form action={updateGoalProgressAction} className="flex gap-2">
                    <input type="hidden" name="goalId" value={goal.id} />
                    <Input name="value" type="number" min={0} max={goal.targetValue} defaultValue={goal.currentValue} aria-label="Valor atual" className="h-8 w-20" />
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
                  <form className="mt-2 grid grid-cols-2 gap-2">
                    <Input name="title" defaultValue={goal.title} aria-label="Título" className="col-span-2" />
                    <select name="type" aria-label="Tipo" defaultValue={goal.type} className="h-9 rounded-md border bg-background px-3 text-sm">
                      <option value="PAGES">Páginas</option>
                      <option value="BOOLEAN">Sim/Não</option>
                    </select>
                    <Input name="targetValue" type="number" defaultValue={goal.targetValue} aria-label="Meta" />
                    <Input name="unit" defaultValue={goal.unit} aria-label="Unidade" />
                    <Input name="startDate" type="date" defaultValue={goal.startDate ? new Date(goal.startDate).toISOString().slice(0, 10) : ""} aria-label="Início" />
                    <Input name="dueDate" type="date" defaultValue={goal.dueDate ? new Date(goal.dueDate).toISOString().slice(0, 10) : ""} aria-label="Prazo" />
                    <Button type="submit" size="sm" variant="secondary">Salvar</Button>
                    <Button
                      type="submit"
                      formAction={deleteGoalAction.bind(null, goal.id)}
                      size="sm"
                      variant="destructive"
                    >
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