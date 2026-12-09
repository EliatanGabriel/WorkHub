"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  createGrowthGoalAction,
  createGrowthStepAction,
  deleteGrowthGoalAction,
  setGrowthGoalProgressAction,
  toggleGrowthStepAction,
  updateGrowthGoalAction,
} from "@/modules/growth/actions";
import { listGrowthGoals, listGrowthProjects } from "@/modules/growth/service";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Folder,
  MoreHorizontal,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";

type Goal = Awaited<ReturnType<typeof listGrowthGoals>>[number];

function PriorityTag({ priority }: { priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" }) {
  const labels: Record<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL", string> = {
    LOW: "Baixa",
    MEDIUM: "Média",
    HIGH: "Alta",
    CRITICAL: "Crítica",
  };
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border border-border bg-muted/30 text-muted-foreground">
      {labels[priority]}
    </span>
  );
}

function HorizonTag({ horizon }: { horizon: string }) {
  const labels: Record<string, string> = {
    DAILY: "Diária",
    WEEKLY: "Semanal",
    MONTHLY: "Mensal",
    YEARLY: "Anual",
    SHORT: "Curto prazo",
    MEDIUM: "Médio prazo",
    LONG: "Longo prazo",
    LONG_TERM: "Longo prazo",
  };
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium bg-card text-primary">
      {labels[horizon]}
    </span>
  );
}

type GoalWithDetails = Goal & {
  priority?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  steps?: Array<{
    id: string;
    goalId: string;
    title: string;
    done: boolean;
    dueDate: string | null;
    position: number;
    createdAt: Date;
    projectId?: string | null;
  }>;
  progress?: number;
  createdAt?: Date;
};

function GoalCard({ goal, projects }: { goal: GoalWithDetails; projects: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const priority = goal.priority as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" || "Média";
  const horizonLabel = HorizonTag({ horizon: goal.horizon });
  const projectNames = goal.steps?.length
    ? goal.steps
        .filter((s) => "projectId" in s)
        .map((s) => projects.find((p) => p === s.projectId) ?? "Projeto")
        .filter(Boolean)
        .join(", ")
    : "Nenhum projeto";

  return (
    <article className="rounded-lg border bg-card p-3 transition-colors hover:border-border">
      <header className="flex items-center gap-3">
        <h3 className="text-sm font-medium truncate">{goal.title}</h3>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="shrink-0 rounded-md p-1.5 text-muted-foreground hover:bg-muted"
          aria-label={expanded ? "Recolher" : "Expandir"}
        >
          {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </header>
      {expanded && (
        <div className="mt-3 space-y-4">
          <div>
            <span className="text-xs font-medium text-muted-foreground">Prioridade</span>
            <PriorityTag priority={priority} />
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground">Prazo</span>
            {horizonLabel}
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground">Projetos</span>
            <span className="text-[10px] text-muted-foreground truncate">{projectNames}</span>
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground">Progresso</span>
            <span className="text-[10px] text-muted-foreground">{goal.progress}%</span>
          </div>
          <div>
            <span className="text-xs font-medium text-muted-foreground">Criado em</span>
            <span className="text-[10px] text-muted-foreground">
              {goal.createdAt ? new Date(goal.createdAt).toLocaleDateString("pt-BR") : "—"}
            </span>
          </div>
          <details className="rounded-lg border bg-muted/20 px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium">Mais opções</summary>
            <div className="mt-2 space-y-2">
              <form action={toggleGrowthStepAction.bind(null, goal.id)} className="hidden">
                <input type="hidden" />
              </form>
              <form action={updateGrowthGoalAction.bind(null, goal.id)} className="hidden">
                <input type="hidden" />
              </form>
              <form action={deleteGrowthGoalAction.bind(null, goal.id)} className="hidden">
                <Button type="submit" variant="ghost" size="sm" className="w-full justify-start text-destructive hover:text-destructive">
                  <Trash2 className="size-3.5" /> Excluir
                </Button>
              </form>
            </div>
          </details>
        </div>
      )}
    </article>
  );
}

export function GrowthGoals({ goals, projects }: { goals: Goal[]; projects: string[] }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | "">("");

  useEffect(() => {
    if (!createOpen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setCreateOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen]);

  const filtered = goals.filter((goal) => {
    if (priorityFilter && (goal as GoalWithDetails).priority !== priorityFilter) return false;
    const normalized = query.trim().toLowerCase();
    return (
      !normalized ||
      (goal as GoalWithDetails).title.toLowerCase().includes(normalized) ||
      ((goal as GoalWithDetails).description?.toLowerCase().includes(normalized) ?? false)
    );
  });

  const summary = {
    total: goals.length,
    active: goals.filter((g: GoalWithDetails) => g.status !== "COMPLETED").length,
    completed: goals.filter((g: GoalWithDetails) => g.status === "COMPLETED").length,
  };

  async function handleCreate(formData: FormData) {
    await createGrowthGoalAction(formData);
    setCreateOpen(false);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Metas e objetivos</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Planeje de longo prazo, acompanhe progresso e conecte com projetos.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)} className="shrink-0">
          + Nova meta
        </Button>
      </header>

      <section className="rounded-xl border bg-card p-3">
        <div className="grid gap-2 lg:grid-cols-[1fr_1fr_1fr]">
          <div>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pesquisar metas"
              className="pl-9"
              aria-label="Pesquisar metas"
            />
          </div>
          <select
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL")}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            aria-label="Filtrar por prioridade"
          >
            <option value="">Todas as prioridades</option>
            <option value="LOW">Baixa</option>
            <option value="Média">Média</option>
            <option value="Alta">Alta</option>
            <option value="Crítica">Crítica</option>
          </select>
        </div>
      </section>

      <section aria-label="Minhas metas" className="space-y-3">
        {filtered.length ? (
          filtered.map((goal) => <GoalCard key={goal.id} goal={goal} projects={projects} />)
        ) : (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <Folder className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-3 text-sm text-muted-foreground">
              {goals.length ? "Nenhuma meta encontrada." : "Você ainda não possui metas."}
            </p>
            {!goals.length && (
              <Button type="button" size="sm" className="mt-3">
                Criar minha primeira meta
              </Button>
            )}
          </div>
        )}
      </section>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6" onClick={() => setCreateOpen(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-goal-title"
            className="w-full max-w-xl rounded-xl border bg-card p-4 shadow-2xl sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h2 id="new-goal-title" className="text-lg font-semibold">
                  Nova meta
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Planeje algo grande e acompanhe o progresso.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCreateOpen(false)}
                aria-label="Fechar"
              >
                <X className="size-4" />
              </Button>
            </div>
            <form action={handleCreate} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">Título</span>
                  <Input name="title" required placeholder="Ex.: Ler 12 livros este ano" autoFocus />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Descrição</span>
                  <Textarea name="description" placeholder="Descreva seus objetivos..." />
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Prazo</span>
                  <select name="horizon" defaultValue="MEDIUM" className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                    <option value="DAILY">Diária</option>
                    <option value="WEEKLY">Semanal</option>
                    <option value="MONTHLY">Mensal</option>
                    <option value="YEARLY">Anual</option>
                    <option value="SHORT">Curto prazo</option>
                    <option value="MEDIUM">Médio prazo</option>
                    <option value="LONG">Longo prazo</option>
                    <option value="LONG_TERM">Longo prazo</option>
                  </select>
                </label>
                <label className="space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Prioridade</span>
                  <select name="priority" defaultValue="Média" className="h-9 w-full rounded-md border bg-background px-3 text-sm">
                    <option value="Baixa">Baixa</option>
                    <option value="Média">Média</option>
                    <option value="Alta">Alta</option>
                    <option value="Crítica">Crítica</option>
                  </select>
                </label>
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">Categoria</span>
                  <Input name="category" placeholder="Categoria" />
                </label>
                <label className="space-y-1.5 sm:col-span-2">
                  <span className="text-xs font-medium text-muted-foreground">Projetos</span>
                  <Input name="projectIds[]" multiple placeholder="Selecione projetos" />
                </label>
              </div>
              <details className="rounded-lg border bg-muted/20 px-3 py-2">
                <summary className="cursor-pointer text-sm font-medium">Mais opções</summary>
                <div className="mt-3 space-y-3 border-t pt-3">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-muted-foreground">Tags</span>
                    <Input name="tags" placeholder="Tags separadas por vírgula" />
                  </label>
                </div>
              </details>
              <div className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit"><CheckCircle2 className="size-4" /> Criar meta</Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}