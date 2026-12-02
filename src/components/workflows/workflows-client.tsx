"use client";

import { useMemo, useState, useTransition, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Flag,
  FolderKanban,
  Globe2,
  GripVertical,
  Info,
  Layers,
  ListTodo,
  Pencil,
  Plus,
  Search,
  Trash2,
  Workflow,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { deleteWorkflowStageAction, reorderWorkflowStagesAction } from "@/modules/workflows/actions";
import { WorkflowStageDialog } from "./workflow-stage-dialog";
import type { WorkflowEntityType, WorkflowProjectOption, WorkflowStageItem, WorkflowStats } from "./types";

type ScopeFilter = "all" | "global" | "project";
type EntityFilter = "all" | WorkflowEntityType;

type FlowGroup = {
  key: string;
  projectId: string | null;
  projectName: string | null;
  entityType: WorkflowEntityType;
  stages: WorkflowStageItem[];
};

const ENTITY_LABEL: Record<WorkflowEntityType, string> = {
  DEMAND: "Demandas",
  TASK: "Tarefas",
};

function sortStages(stages: WorkflowStageItem[]) {
  return [...stages].sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt));
}

function buildGroups(stages: WorkflowStageItem[]): FlowGroup[] {
  const groups = new Map<string, FlowGroup>();
  for (const stage of stages) {
    const key = `${stage.projectId ?? "global"}:${stage.entityType}`;
    const group = groups.get(key) ?? {
      key,
      projectId: stage.projectId,
      projectName: stage.projectName,
      entityType: stage.entityType,
      stages: [],
    };
    group.stages.push(stage);
    groups.set(key, group);
  }
  return Array.from(groups.values())
    .map((group) => ({ ...group, stages: sortStages(group.stages) }))
    .sort((a, b) => {
      if (a.projectId === null && b.projectId !== null) return -1;
      if (a.projectId !== null && b.projectId === null) return 1;
      const nameA = a.projectName ?? "";
      const nameB = b.projectName ?? "";
      if (nameA !== nameB) return nameA.localeCompare(nameB, "pt-BR");
      return a.entityType === b.entityType ? 0 : a.entityType === "DEMAND" ? -1 : 1;
    });
}

export function WorkflowsClient({
  stages,
  projects,
  stats,
}: {
  stages: WorkflowStageItem[];
  projects: WorkflowProjectOption[];
  stats: WorkflowStats;
}) {
  const router = useRouter();
  const [serverSnapshot, setServerSnapshot] = useState(stages);
  const [items, setItems] = useState(stages);
  if (serverSnapshot !== stages) {
    setServerSnapshot(stages);
    setItems(stages);
  }
  const [scope, setScope] = useState<ScopeFilter>("all");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<EntityFilter>("all");
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<WorkflowStageItem | null>(null);
  const [defaults, setDefaults] = useState<{ projectId: string | null; entityType: WorkflowEntityType }>({
    projectId: null,
    entityType: "DEMAND",
  });
  const [deleteTarget, setDeleteTarget] = useState<WorkflowStageItem | null>(null);
  const [dragging, setDragging] = useState<{ id: string; groupKey: string } | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const projectNameMap = useMemo(() => new Map(projects.map((project) => [project.id, project.name])), [projects]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((stage) => {
      if (entityFilter !== "all" && stage.entityType !== entityFilter) return false;
      if (term && !stage.name.toLowerCase().includes(term)) return false;
      if (scope === "global") return stage.projectId === null;
      if (scope === "project") {
        if (projectFilter !== "all") return stage.projectId === projectFilter || stage.projectId === null;
        return stage.projectId !== null;
      }
      return true;
    });
  }, [items, scope, projectFilter, entityFilter, query]);

  const groups = useMemo(() => buildGroups(visible), [visible]);
  const selectedProjectName = projectFilter !== "all" ? projectNameMap.get(projectFilter) : null;
  const hasFilters = scope !== "all" || projectFilter !== "all" || entityFilter !== "all" || query.trim().length > 0;

  const scopeCounts = {
    all: items.length,
    global: items.filter((stage) => stage.projectId === null).length,
    project: items.filter((stage) => stage.projectId !== null).length,
  };
  const entityCounts = {
    all: items.length,
    DEMAND: items.filter((stage) => stage.entityType === "DEMAND").length,
    TASK: items.filter((stage) => stage.entityType === "TASK").length,
  };

  function openCreate(projectId: string | null = null, entityType: WorkflowEntityType = "DEMAND") {
    setEditing(null);
    setDefaults({ projectId, entityType });
    setDialogOpen(true);
  }

  function openEdit(stage: WorkflowStageItem) {
    setEditing(stage);
    setDefaults({ projectId: stage.projectId, entityType: stage.entityType });
    setDialogOpen(true);
  }

  function resetFilters() {
    setScope("all");
    setProjectFilter("all");
    setEntityFilter("all");
    setQuery("");
  }

  function persistOrder(groupStages: WorkflowStageItem[], successMessage: string) {
    const ordered = groupStages.map((stage, index) => ({ ...stage, position: index }));
    const orderedIds = ordered.map((stage) => stage.id);
    const orderById = new Map(ordered.map((stage) => [stage.id, stage.position]));
    const previous = items;
    setItems((current) =>
      current.map((stage) => (orderById.has(stage.id) ? { ...stage, position: orderById.get(stage.id)! } : stage)),
    );
    startTransition(async () => {
      const result = await reorderWorkflowStagesAction(orderedIds);
      if (!result.ok) {
        setItems(previous);
        toast.error(result.error);
        return;
      }
      toast.success(successMessage);
      router.refresh();
    });
  }

  function moveStage(stage: WorkflowStageItem, groupStages: WorkflowStageItem[], direction: -1 | 1) {
    const index = groupStages.findIndex((item) => item.id === stage.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= groupStages.length) return;
    const next = [...groupStages];
    [next[index], next[target]] = [next[target], next[index]];
    persistOrder(next, "Ordem das etapas atualizada");
  }

  function handleDrop(event: DragEvent<HTMLDivElement>, group: FlowGroup, targetId: string) {
    event.preventDefault();
    setDragOverId(null);
    if (!dragging || dragging.groupKey !== group.key || dragging.id === targetId) {
      setDragging(null);
      return;
    }
    const fromIndex = group.stages.findIndex((stage) => stage.id === dragging.id);
    const toIndex = group.stages.findIndex((stage) => stage.id === targetId);
    if (fromIndex < 0 || toIndex < 0) {
      setDragging(null);
      return;
    }
    const next = [...group.stages];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    setDragging(null);
    persistOrder(next, "Ordem das etapas atualizada");
  }

  function handleDelete() {
    if (!deleteTarget) return;
    startTransition(async () => {
      const result = await deleteWorkflowStageAction(deleteTarget.id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Etapa excluída");
      setDeleteTarget(null);
      router.refresh();
    });
  }

  const emptyState = items.length === 0 ? (
    <EmptyState
      icon="empty"
      title="Nenhuma etapa configurada"
      description="As etapas personalizadas ajudam a enxergar o fluxo de demandas e tarefas. Crie a primeira etapa para começar. Sem etapas configuradas, os Kanbans seguem usando os status padrão do sistema."
      action={
        <Button onClick={() => openCreate()}>
          <Plus className="size-4" />
          Criar primeira etapa
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon="search"
      title="Nenhuma etapa encontrada"
      description="Ajuste os filtros ou a busca para visualizar outras etapas do fluxo."
      action={
        <Button variant="outline" onClick={resetFilters}>
          Limpar filtros
        </Button>
      }
    />
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <Workflow className="size-6 text-primary" />
            Workflows
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Configure e organize as etapas dos seus processos</p>
        </div>
        <Button onClick={() => openCreate()} className="self-start">
          <Plus className="size-4" />
          Nova etapa
        </Button>
      </div>

      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Card className="border-border/60">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Total de etapas</span>
              <Workflow className="size-4 text-primary" />
            </div>
            <p className="mt-2 text-2xl font-semibold">{stats.total}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {stats.demands} em demandas · {stats.tasks} em tarefas
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Globais</span>
              <Globe2 className="size-4 text-sky-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-sky-600 dark:text-sky-400">{stats.global}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Aplicáveis a qualquer projeto</p>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Por projeto</span>
              <FolderKanban className="size-4 text-violet-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-violet-600 dark:text-violet-400">{stats.project}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Etapas específicas de projetos</p>
          </CardContent>
        </Card>
        <Card className="border-border/60">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">Workflows configurados</span>
              <Layers className="size-4 text-emerald-500" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-emerald-600 dark:text-emerald-400">{stats.flows}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Escopos com etapas definidas</p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border/60 bg-muted/30 p-3">
        <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          As etapas abaixo descrevem a organização visual do fluxo. Os Kanbans de demandas e tarefas continuam usando os
          status padrão do sistema — quando não há etapas personalizadas, nada muda no Kanban.
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-border/60 bg-card/40 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Escopo</span>
          {(
            [
              { id: "all", label: "Todos", count: scopeCounts.all },
              { id: "global", label: "Globais", count: scopeCounts.global },
              { id: "project", label: "Por projeto", count: scopeCounts.project },
            ] as const
          ).map((option) => (
            <Button
              key={option.id}
              size="sm"
              variant={scope === option.id ? "default" : "outline"}
              className="h-8"
              onClick={() => {
                setScope(option.id);
                if (option.id !== "project") setProjectFilter("all");
              }}
            >
              {option.label}
              <span
                className={cn(
                  "ml-1.5 rounded-full px-1.5 text-[10px]",
                  scope === option.id ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground",
                )}
              >
                {option.count}
              </span>
            </Button>
          ))}

          {scope === "project" && (
            <select
              value={projectFilter}
              onChange={(event) => setProjectFilter(event.target.value)}
              aria-label="Selecionar projeto"
              className="ml-auto h-8 rounded-md border bg-background px-3 text-sm"
            >
              <option value="all">Todos os projetos</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
          <span className="text-xs font-medium text-muted-foreground">Tipo</span>
          {(
            [
              { id: "all", label: "Demandas e tarefas", count: entityCounts.all },
              { id: "DEMAND", label: "Demandas", count: entityCounts.DEMAND },
              { id: "TASK", label: "Tarefas", count: entityCounts.TASK },
            ] as const
          ).map((option) => (
            <Button
              key={option.id}
              size="sm"
              variant={entityFilter === option.id ? "default" : "outline"}
              className="h-8"
              onClick={() => setEntityFilter(option.id)}
            >
              {option.label}
              <span
                className={cn(
                  "ml-1.5 rounded-full px-1.5 text-[10px]",
                  entityFilter === option.id ? "bg-primary-foreground/20" : "bg-muted text-muted-foreground",
                )}
              >
                {option.count}
              </span>
            </Button>
          ))}

          <div className="relative ml-auto w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar etapa..."
              className="h-8 pl-9"
              aria-label="Buscar etapa"
            />
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <Card className="border-border/60">
          <CardContent className="p-0">{emptyState}</CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {scope === "project" && projectFilter !== "all" && !groups.some((group) => group.projectId === projectFilter) && (
            <div className="flex flex-col gap-2 rounded-xl border border-dashed border-border bg-muted/20 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-medium">{selectedProjectName} ainda não tem etapas próprias</p>
                <p className="text-xs text-muted-foreground">As etapas globais acima também se aplicam a este projeto.</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => openCreate(projectFilter, "DEMAND")}>
                <Plus className="size-4" />
                Criar etapa do projeto
              </Button>
            </div>
          )}

          {groups.map((group) => (
            <section key={group.key} className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-semibold">
                  {group.projectId === null ? (
                    <Globe2 className="size-4 text-sky-500" />
                  ) : (
                    <FolderKanban className="size-4 text-violet-500" />
                  )}
                  {group.projectName ?? "Global"}
                </h2>
                <Badge variant={group.entityType === "DEMAND" ? "default" : "secondary"} className="gap-1">
                  <ListTodo className="size-3" />
                  {ENTITY_LABEL[group.entityType]}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {group.stages.length} {group.stages.length === 1 ? "etapa" : "etapas"}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="ml-auto h-7"
                  onClick={() => openCreate(group.projectId, group.entityType)}
                >
                  <Plus className="size-3.5" />
                  Adicionar
                </Button>
              </div>

              <div className="overflow-x-auto pb-2">
                <div className="flex min-w-max items-stretch gap-1">
                  {group.stages.map((stage, index) => (
                    <div key={stage.id} className="flex items-stretch">
                      {index > 0 && (
                        <div className="flex w-6 items-center justify-center text-muted-foreground/40" aria-hidden>
                          <ChevronRight className="size-4" />
                        </div>
                      )}
                      <div
                        data-testid={`workflow-stage-${stage.id}`}
                        draggable
                        onDragStart={(event) => {
                          event.dataTransfer.effectAllowed = "move";
                          setDragging({ id: stage.id, groupKey: group.key });
                        }}
                        onDragEnd={() => {
                          setDragging(null);
                          setDragOverId(null);
                        }}
                        onDragOver={(event) => {
                          event.preventDefault();
                          event.dataTransfer.dropEffect = "move";
                          if (dragOverId !== stage.id) setDragOverId(stage.id);
                        }}
                        onDragLeave={() => setDragOverId((current) => (current === stage.id ? null : current))}
                        onDrop={(event) => handleDrop(event, group, stage.id)}
                        style={{ borderLeftColor: stage.color, backgroundColor: `${stage.color}0d` }}
                        className={cn(
                          "group/stage relative flex w-56 shrink-0 cursor-grab flex-col rounded-xl border border-l-4 border-border/60 bg-card p-3 shadow-sm transition-all active:cursor-grabbing",
                          dragging?.id === stage.id && "opacity-50",
                          dragOverId === stage.id && dragging?.id !== stage.id && "ring-2 ring-primary/40",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex size-5 items-center justify-center rounded-full bg-background/80 text-[10px] font-semibold text-muted-foreground ring-1 ring-border/60">
                            {index + 1}
                          </span>
                          <div className="flex items-center gap-0.5">
                            <GripVertical className="size-3.5 text-muted-foreground/50" aria-hidden />
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Editar etapa ${stage.name}`}
                              onClick={() => openEdit(stage)}
                            >
                              <Pencil className="size-3" />
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Excluir etapa ${stage.name}`}
                              className="text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteTarget(stage)}
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          </div>
                        </div>

                        <div className="mt-2 flex flex-1 items-start gap-2">
                          <span
                            className="mt-1 size-2.5 shrink-0 rounded-full ring-2 ring-background"
                            style={{ backgroundColor: stage.color }}
                          />
                          <div className="min-w-0 space-y-1">
                            <p className="break-words text-sm font-medium leading-snug">{stage.name}</p>
                            {stage.isFinal && (
                              <Badge
                                variant="outline"
                                className="h-4 gap-0.5 border-amber-500/30 bg-amber-500/10 px-1.5 text-[9px] text-amber-700 dark:text-amber-400"
                              >
                                <Flag className="size-2.5" />
                                Final
                              </Badge>
                            )}
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between border-t border-border/40 pt-1.5">
                          <span className="text-[10px] text-muted-foreground">
                            {group.projectId === null ? "Global" : "Projeto"}
                          </span>
                          <div className="flex items-center gap-0.5">
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Mover ${stage.name} para a esquerda`}
                              disabled={index === 0 || pending}
                              onClick={() => moveStage(stage, group.stages, -1)}
                            >
                              <ChevronLeft className="size-3" />
                            </Button>
                            <Button
                              size="icon-xs"
                              variant="ghost"
                              aria-label={`Mover ${stage.name} para a direita`}
                              disabled={index === group.stages.length - 1 || pending}
                              onClick={() => moveStage(stage, group.stages, 1)}
                            >
                              <ChevronRight className="size-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => openCreate(group.projectId, group.entityType)}
                    className="flex w-36 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border/70 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary"
                  >
                    <Plus className="size-4" />
                    Nova etapa
                  </button>
                </div>
              </div>
            </section>
          ))}

          {hasFilters && (
            <div className="flex justify-center">
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Limpar filtros
              </Button>
            </div>
          )}
        </div>
      )}

      <WorkflowStageDialog
        key={`${dialogOpen ? "open" : "closed"}:${editing?.id ?? "new"}:${defaults.projectId ?? "global"}:${defaults.entityType}`}
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open);
          if (!open) setEditing(null);
        }}
        stage={editing}
        projects={projects}
        stages={items}
        defaultProjectId={defaults.projectId}
        defaultEntityType={defaults.entityType}
        onSaved={(mode) => {
          toast.success(mode === "create" ? "Etapa criada" : "Etapa atualizada");
          router.refresh();
        }}
      />

      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !pending) setDeleteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir etapa</DialogTitle>
            <DialogDescription>
              Tem certeza de que deseja excluir esta etapa do fluxo? Esta ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className="space-y-3">
              <div
                className="flex items-center gap-2 rounded-lg border border-l-4 border-border/60 bg-muted/20 p-3"
                style={{ borderLeftColor: deleteTarget.color }}
              >
                <span className="size-2.5 rounded-full" style={{ backgroundColor: deleteTarget.color }} />
                <span className="truncate text-sm font-medium">{deleteTarget.name}</span>
                {deleteTarget.isFinal && <Badge variant="outline">Final</Badge>}
              </div>
              <p className="text-xs text-muted-foreground">
                Demandas e tarefas já existentes não serão alteradas. Apenas a configuração desta etapa será removida.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button type="button" variant="destructive" disabled={pending} onClick={handleDelete}>
              <Trash2 className="size-4" />
              {pending ? "Excluindo..." : "Excluir etapa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
