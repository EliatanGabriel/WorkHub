"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  CircleDashed,
  GitBranch,
  GripVertical,
  Info,
  ListTree,
  Maximize2,
  Minus,
  Plus,
  Search,
  SlidersHorizontal,
  Timer,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { GanttDependency, GanttItem, GanttItemType, GanttProject, GanttUser, GanttView } from "./types";
import {
  DAY_MS,
  TYPE_META,
  TYPE_ORDER,
  VIEW_CONFIG,
  addDaysKey,
  addMonthsKey,
  buildColumns,
  buildWindow,
  getItemDates,
  isCompletedStatus,
  isInProgressStatus,
  isOverdue,
  itemOverlapsRange,
  itemOverlapsWindow,
  priorityMeta,
  statusMeta,
  toDateKey,
} from "./gantt-utils";
import { GanttDetailSheet } from "./gantt-detail-sheet";
import { GanttTimeline, type TimelineGroup } from "./gantt-timeline";

type PeriodFilter = "all" | "overdue" | "today" | "next7" | "next30";

type Filters = {
  q: string;
  project: string;
  type: "all" | GanttItemType;
  status: string;
  priority: string;
  assignee: string;
  period: PeriodFilter;
};

const EMPTY_FILTERS: Filters = {
  q: "",
  project: "all",
  type: "all",
  status: "all",
  priority: "all",
  assignee: "all",
  period: "all",
};

const ZOOM_STEPS = [0.75, 1, 1.25, 1.5];

const STATUS_GROUPS: { type: GanttItemType; label: string; statuses: string[] }[] = [
  { type: "MILESTONE", label: "Milestones", statuses: ["PLANEJADA", "ATIVA", "CONCLUIDA", "CANCELADA"] },
  {
    type: "DEMAND",
    label: "Bugs",
    statuses: ["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"],
  },
  { type: "TASK", label: "Tarefas", statuses: ["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"] },
  { type: "STAGE", label: "Etapas do planejamento", statuses: ["PLANEJADA", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"] },
];

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  all: "Todo o período",
  overdue: "Atrasados",
  today: "Hoje",
  next7: "Próximos 7 dias",
  next30: "Próximos 30 dias",
};

function filtersEqual(a: Filters, b: Filters) {
  return (
    a.q === b.q &&
    a.project === b.project &&
    a.type === b.type &&
    a.status === b.status &&
    a.priority === b.priority &&
    a.assignee === b.assignee &&
    a.period === b.period
  );
}

function normalizeFilters(filters: Filters): Filters {
  if (filters.type !== "all" && filters.status !== "all" && !filters.status.startsWith(`${filters.type}:`)) {
    return { ...filters, status: "all" };
  }
  return filters;
}

function filterItems(items: GanttItem[], filters: Filters, todayKey: string) {
  const term = filters.q.trim().toLowerCase();
  return items.filter((item) => {
    if (filters.project !== "all") {
      if (filters.project === "none" ? item.projectId !== null : item.projectId !== filters.project) return false;
    }
    if (filters.type !== "all" && item.type !== filters.type) return false;
    if (filters.status !== "all") {
      const separator = filters.status.indexOf(":");
      const type = filters.status.slice(0, separator);
      const status = filters.status.slice(separator + 1);
      if (item.type !== type || item.status !== status) return false;
    }
    if (filters.priority !== "all" && item.priority !== filters.priority) return false;
    if (filters.assignee !== "all") {
      if (filters.assignee === "none" ? item.assigneeId !== null : item.assigneeId !== filters.assignee) return false;
    }
    if (filters.period !== "all") {
      if (filters.period === "overdue" && !isOverdue(item, todayKey)) return false;
      if (filters.period === "today" && !itemOverlapsRange(item, todayKey, todayKey)) return false;
      if (filters.period === "next7" && !itemOverlapsRange(item, todayKey, addDaysKey(todayKey, 7))) return false;
      if (filters.period === "next30" && !itemOverlapsRange(item, todayKey, addDaysKey(todayKey, 30))) return false;
    }
    if (term) {
      const haystack = `${item.title} ${item.projectName ?? ""} ${item.assigneeName ?? ""} ${item.description ?? ""}`.toLowerCase();
      if (!haystack.includes(term)) return false;
    }
    return true;
  });
}

function sortItems(a: GanttItem, b: GanttItem) {
  const datesA = getItemDates(a);
  const datesB = getItemDates(b);
  const startA = datesA?.startMs ?? Number.MAX_SAFE_INTEGER;
  const startB = datesB?.startMs ?? Number.MAX_SAFE_INTEGER;
  if (startA !== startB) return startA - startB;
  const endA = datesA?.endMs ?? Number.MAX_SAFE_INTEGER;
  const endB = datesB?.endMs ?? Number.MAX_SAFE_INTEGER;
  if (endA !== endB) return endA - endB;
  if (TYPE_ORDER[a.type] !== TYPE_ORDER[b.type]) return TYPE_ORDER[a.type] - TYPE_ORDER[b.type];
  return a.title.localeCompare(b.title, "pt-BR");
}

function sortGroups(a: TimelineGroup, b: TimelineGroup) {
  if (!a.project && b.project) return 1;
  if (a.project && !b.project) return -1;
  if (a.project && b.project) {
    const startA = a.project.start ?? a.project.end ?? "9999-12-31";
    const startB = b.project.start ?? b.project.end ?? "9999-12-31";
    if (startA !== startB) return startA.localeCompare(startB);
    return a.project.name.localeCompare(b.project.name, "pt-BR");
  }
  return 0;
}

function buildGroups(items: GanttItem[], projects: GanttProject[]): TimelineGroup[] {
  const buckets = new Map<string, GanttItem[]>();
  for (const item of items) {
    const key = item.projectId ?? "__none__";
    const bucket = buckets.get(key);
    if (bucket) bucket.push(item);
    else buckets.set(key, [item]);
  }

  const groups: TimelineGroup[] = [];
  for (const project of projects) {
    const projectItems = buckets.get(project.id);
    if (projectItems?.length) {
      groups.push({ key: project.id, project, items: projectItems.sort(sortItems) });
    }
  }
  const unassigned = buckets.get("__none__");
  if (unassigned?.length) {
    groups.push({ key: "__none__", project: null, items: unassigned.sort(sortItems) });
  }
  return groups.sort(sortGroups);
}

function activeChipEntries(filters: Filters, projects: GanttProject[], users: GanttUser[]) {
  const chips: { key: keyof Filters; label: string }[] = [];
  if (filters.q.trim()) chips.push({ key: "q", label: `Busca: ${filters.q.trim()}` });
  if (filters.project !== "all") {
    const project = projects.find((entry) => entry.id === filters.project);
    chips.push({ key: "project", label: `Projeto: ${project?.name ?? "Sem projeto"}` });
  }
  if (filters.type !== "all") chips.push({ key: "type", label: `Tipo: ${TYPE_META[filters.type].label}` });
  if (filters.status !== "all") {
    const separator = filters.status.indexOf(":");
    const status = filters.status.slice(separator + 1);
    chips.push({ key: "status", label: `Status: ${statusMeta(status).label}` });
  }
  if (filters.priority !== "all") chips.push({ key: "priority", label: `Prioridade: ${priorityMeta(filters.priority)?.label ?? filters.priority}` });
  if (filters.assignee !== "all") {
    const user = users.find((entry) => entry.id === filters.assignee);
    chips.push({ key: "assignee", label: `Responsável: ${user?.name ?? "Sem responsável"}` });
  }
  if (filters.period !== "all") chips.push({ key: "period", label: `Período: ${PERIOD_LABELS[filters.period]}` });
  return chips;
}

function Legend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border/60 px-3 py-2.5 text-[11px] text-muted-foreground">
      <span className="font-medium text-foreground">Legenda</span>
      {(["MILESTONE", "DEMAND", "TASK", "STAGE"] as const).map((type) => (
        <span key={type} className="inline-flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", TYPE_META[type].dot)} />
          {TYPE_META[type].label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2 w-5 rounded-sm bg-emerald-500/70" />
        Concluído
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2 rounded-full border border-red-500 bg-red-500/20" />
        Atrasado
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-3 w-px bg-primary" />
        Hoje
      </span>
      <span className="inline-flex items-center gap-1.5">
        <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
          <path d="M1 5 H21" stroke="currentColor" strokeWidth="1" fill="none" />
          <path d="M17 2 L21 5 L17 8 Z" fill="currentColor" />
        </svg>
        Dependência
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="relative h-2 w-5 overflow-hidden rounded-sm bg-sky-500/20">
          <span className="absolute inset-y-0 left-0 w-3 bg-sky-500/80" />
        </span>
        Progresso
      </span>
    </div>
  );
}

function KpiCard({
  testId,
  label,
  value,
  hint,
  icon: Icon,
  tone,
  background,
}: {
  testId: string;
  label: string;
  value: number;
  hint: string;
  icon: typeof ListTree;
  tone: string;
  background: string;
}) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-[11px] text-muted-foreground">{label}</span>
          <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", background, tone)}>
            <Icon className="size-3.5" />
          </span>
        </div>
        <p className={cn("mt-1.5 text-2xl font-semibold leading-none", tone)} data-testid={testId}>
          {value}
        </p>
        <p className="mt-1 truncate text-[10px] text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

export function GanttClient({
  items,
  projects,
  users,
  dependencies,
  todayKey,
}: {
  items: GanttItem[];
  projects: GanttProject[];
  users: GanttUser[];
  dependencies: GanttDependency[];
  todayKey: string;
}) {
  const [draft, setDraft] = useState<Filters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [view, setView] = useState<GanttView>("week");
  const [anchor, setAnchor] = useState(todayKey);
  const [zoom, setZoom] = useState(1);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showUndated, setShowUndated] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollModeRef = useRef("");

  const filtered = useMemo(() => filterItems(items, applied, todayKey), [items, applied, todayKey]);
  const scheduled = useMemo(() => filtered.filter((item) => getItemDates(item)), [filtered]);
  const undated = useMemo(() => filtered.filter((item) => !getItemDates(item)), [filtered]);
  const rangeWindow = useMemo(() => buildWindow(view, anchor, zoom, todayKey), [view, anchor, zoom, todayKey]);
  const { columns, bands } = useMemo(() => buildColumns(rangeWindow, todayKey), [rangeWindow, todayKey]);
  const visibleScheduled = useMemo(
    () => scheduled.filter((item) => itemOverlapsWindow(item, rangeWindow)),
    [scheduled, rangeWindow],
  );
  const groups = useMemo(() => buildGroups(visibleScheduled, projects), [visibleScheduled, projects]);
  const selectedItem = selectedId ? items.find((item) => item.id === selectedId) ?? null : null;
  const activeChips = useMemo(() => activeChipEntries(applied, projects, users), [applied, projects, users]);
  const hasActiveFilters = !filtersEqual(applied, EMPTY_FILTERS);
  const pendingChanges = !filtersEqual(draft, applied);
  const advancedActiveCount = [applied.status, applied.priority, applied.assignee, applied.period].filter(
    (value) => value !== "all",
  ).length;

  const stats = useMemo(() => {
    const filteredIds = new Set(filtered.map((item) => item.id));
    return {
      total: filtered.length,
      scheduled: scheduled.length,
      undated: undated.length,
      visible: visibleScheduled.length,
      inProgress: filtered.filter((item) => isInProgressStatus(item.status)).length,
      completed: filtered.filter((item) => isCompletedStatus(item.status)).length,
      overdue: filtered.filter((item) => isOverdue(item, todayKey)).length,
      dependencies: dependencies.filter(
        (dependency) => filteredIds.has(dependency.fromTaskId) && filteredIds.has(dependency.toTaskId),
      ).length,
    };
  }, [filtered, scheduled, undated, visibleScheduled, dependencies, todayKey]);

  const allCollapsed = groups.length > 0 && groups.every((group) => collapsed.has(group.key));

  const firstVisibleX = useMemo(() => {
    let first: number | null = null;
    for (const item of visibleScheduled) {
      const dates = getItemDates(item);
      if (!dates) continue;
      const startMs = Math.max(dates.startMs, rangeWindow.startMs);
      const x = ((startMs - rangeWindow.startMs) / DAY_MS) * rangeWindow.pxPerDay;
      if (first === null || x < first) first = x;
    }
    return first;
  }, [visibleScheduled, rangeWindow]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const modeKey = `${view}:${zoom}`;
    if (scrollModeRef.current === modeKey) return;
    scrollModeRef.current = modeKey;
    const target = rangeWindow.todayX ?? firstVisibleX;
    if (target === null) return;
    const offset = Math.min(element.clientWidth * 0.45, 220);
    element.scrollLeft = Math.max(0, target - offset);
  }, [view, zoom, rangeWindow.todayX, firstVisibleX, stats.visible]);

  function updateDraft<K extends keyof Filters>(key: K, value: Filters[K]) {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      if (key === "type" && next.status !== "all" && !next.status.startsWith(`${value}:`)) {
        next.status = "all";
      }
      return next;
    });
  }

  function applyFilters() {
    const next = normalizeFilters(draft);
    setDraft(next);
    setApplied(next);
    setAdvancedOpen(false);
    if (!filtersEqual(applied, next)) toast.success("Filtros aplicados");
  }

  function clearFilters() {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    toast.success("Filtros limpos");
  }

  function removeFilter(key: keyof Filters) {
    const next = { ...applied, [key]: EMPTY_FILTERS[key] };
    setDraft(next);
    setApplied(next);
  }

  function navigate(direction: -1 | 1) {
    setAnchor((current) => {
      if (view === "day") return addDaysKey(current, direction * VIEW_CONFIG.day.stepDays);
      if (view === "week") return addDaysKey(current, direction * VIEW_CONFIG.week.stepDays);
      return addMonthsKey(current, direction * 3);
    });
  }

  function goToday() {
    setAnchor(todayKey);
  }

  function fitToContent() {
    const dates = scheduled.map((item) => getItemDates(item)).filter((entry): entry is NonNullable<typeof entry> => Boolean(entry));
    if (dates.length === 0) {
      goToday();
      return;
    }
    const min = Math.min(...dates.map((entry) => entry.startMs));
    const max = Math.max(...dates.map((entry) => entry.endMs));
    const spanDays = (max - min) / DAY_MS + 1;
    setView(spanDays <= 45 ? "day" : spanDays <= 240 ? "week" : "month");
    setZoom(1);
    setAnchor(toDateKey(min + (max - min) / 2));
  }

  function zoomBy(direction: -1 | 1) {
    setZoom((current) => {
      const index = ZOOM_STEPS.indexOf(current);
      const nextIndex = Math.max(0, Math.min(ZOOM_STEPS.length - 1, (index < 0 ? 1 : index) + direction));
      return ZOOM_STEPS[nextIndex];
    });
  }

  function toggleGroup(key: string) {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function toggleAllGroups() {
    if (allCollapsed) setCollapsed(new Set());
    else setCollapsed(new Set(groups.map((group) => group.key)));
  }

  const statusGroups = STATUS_GROUPS.filter((group) => draft.type === "all" || group.type === draft.type);
  const undatedOpen = showUndated || scheduled.length === 0;

  if (items.length === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
              <CalendarRange className="size-6 text-primary" />
              Cronograma (Gantt)
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Acompanhe projetos, atividades, prazos e dependências em uma linha do tempo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start">
            <Button variant="outline" size="sm" render={<Link href="/projects/new" />}>
              <Plus className="size-3.5" />
              Novo projeto
            </Button>
            <Button size="sm" render={<Link href="/tasks/new" />}>
              <Plus className="size-3.5" />
              Nova tarefa
            </Button>
          </div>
        </div>

        <Card className="border-border/60">
          <CardContent className="p-0">
            <EmptyState
              icon="calendar"
              title="Seu cronograma começa com datas"
              description="O Gantt é montado a partir de projetos, milestones, bugs e tarefas com datas de início ou término definidas."
              action={
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button size="sm" render={<Link href="/projects/new" />}>
                    <Plus className="size-3.5" />
                    Criar projeto
                  </Button>
                  <Button size="sm" variant="outline" render={<Link href="/bugs" />}>
                    Novo bug
                  </Button>
                  <Button size="sm" variant="outline" render={<Link href="/tasks/new" />}>
                    Nova tarefa
                  </Button>
                </div>
              }
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <CalendarRange className="size-6 text-primary" />
            Cronograma (Gantt)
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Acompanhe projetos, atividades, prazos e dependências em uma linha do tempo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <Button variant="outline" size="sm" render={<Link href="/projects/new" />}>
            <Plus className="size-3.5" />
            Novo projeto
          </Button>
          <Button size="sm" render={<Link href="/tasks/new" />}>
            <Plus className="size-3.5" />
            Nova tarefa
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-5">
        <KpiCard
          testId="gantt-kpi-total"
          label="Total de itens"
          value={stats.total}
          hint={`${stats.scheduled} com datas · ${stats.undated} sem datas`}
          icon={ListTree}
          tone="text-foreground"
          background="bg-muted"
        />
        <KpiCard
          testId="gantt-kpi-progress"
          label="Em andamento"
          value={stats.inProgress}
          hint="Ativos ou em revisão"
          icon={Timer}
          tone="text-blue-600 dark:text-blue-400"
          background="bg-blue-500/10"
        />
        <KpiCard
          testId="gantt-kpi-completed"
          label="Concluídos"
          value={stats.completed}
          hint="Status concluído"
          icon={CheckCircle2}
          tone="text-emerald-600 dark:text-emerald-400"
          background="bg-emerald-500/10"
        />
        <KpiCard
          testId="gantt-kpi-overdue"
          label="Atrasados"
          value={stats.overdue}
          hint="Prazo vencido e em aberto"
          icon={AlertTriangle}
          tone="text-red-600 dark:text-red-400"
          background="bg-red-500/10"
        />
        <KpiCard
          testId="gantt-kpi-dependencies"
          label="Dependências"
          value={stats.dependencies}
          hint="Entre itens filtrados"
          icon={GitBranch}
          tone="text-violet-600 dark:text-violet-400"
          background="bg-violet-500/10"
        />
      </div>

      <Card className="border-border/60">
        <CardContent className="space-y-3 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[190px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={draft.q}
                onChange={(event) => updateDraft("q", event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") applyFilters();
                }}
                placeholder="Buscar item, projeto ou responsável"
                aria-label="Buscar no cronograma"
                data-testid="gantt-search"
                className="h-8 pl-9"
              />
            </div>

            <Select value={draft.project} onValueChange={(value) => updateDraft("project", String(value ?? "all"))}>
              <SelectTrigger className="h-8 w-full sm:w-[180px]" aria-label="Projeto" data-testid="gantt-project">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os projetos</SelectItem>
                <SelectItem value="none">Sem projeto</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={draft.type}
              onValueChange={(value) => updateDraft("type", (value as Filters["type"]) ?? "all")}
            >
              <SelectTrigger className="h-8 w-full sm:w-[150px]" aria-label="Tipo de item" data-testid="gantt-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os tipos</SelectItem>
                <SelectItem value="MILESTONE">Milestones</SelectItem>
                <SelectItem value="DEMAND">Bugs</SelectItem>
                <SelectItem value="TASK">Tarefas</SelectItem>
                <SelectItem value="STAGE">Etapas do planejamento</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant={advancedOpen ? "secondary" : "outline"}
              size="sm"
              onClick={() => setAdvancedOpen((current) => !current)}
              aria-expanded={advancedOpen}
              data-testid="gantt-advanced"
            >
              <SlidersHorizontal className="size-3.5" />
              Filtros
              {advancedActiveCount > 0 && (
                <span className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-primary-foreground">
                  {advancedActiveCount}
                </span>
              )}
              <ChevronDown className={cn("size-3.5 transition-transform", advancedOpen && "rotate-180")} />
            </Button>

            <Button size="sm" onClick={applyFilters} data-testid="gantt-apply" className="relative">
              <Check className="size-3.5" />
              Aplicar filtros
              {pendingChanges && (
                <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-amber-400 ring-2 ring-background" />
              )}
            </Button>

            {(hasActiveFilters || pendingChanges) && (
              <Button size="sm" variant="ghost" onClick={clearFilters} data-testid="gantt-clear">
                <X className="size-3.5" />
                Limpar
              </Button>
            )}
          </div>

          {pendingChanges && (
            <p className="flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-400">
              <CircleDashed className="size-3.5" />
              Há alterações de filtro ainda não aplicadas.
            </p>
          )}

          {advancedOpen && (
            <div className="grid gap-3 border-t border-border/60 pt-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Status</span>
                <Select value={draft.status} onValueChange={(value) => updateDraft("status", String(value ?? "all"))}>
                  <SelectTrigger className="h-8 w-full" aria-label="Status" data-testid="gantt-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os status</SelectItem>
                    {statusGroups.map((group) => (
                      <SelectGroup key={group.type}>
                        <SelectLabel>{group.label}</SelectLabel>
                        {group.statuses.map((status) => (
                          <SelectItem key={status} value={`${group.type}:${status}`}>
                            {statusMeta(status).label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Prioridade</span>
                <Select value={draft.priority} onValueChange={(value) => updateDraft("priority", String(value ?? "all"))}>
                  <SelectTrigger className="h-8 w-full" aria-label="Prioridade" data-testid="gantt-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas as prioridades</SelectItem>
                    <SelectItem value="BAIXA">Baixa</SelectItem>
                    <SelectItem value="MEDIA">Média</SelectItem>
                    <SelectItem value="ALTA">Alta</SelectItem>
                    <SelectItem value="CRITICA">Crítica</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Responsável</span>
                <Select value={draft.assignee} onValueChange={(value) => updateDraft("assignee", String(value ?? "all"))}>
                  <SelectTrigger className="h-8 w-full" aria-label="Responsável" data-testid="gantt-assignee">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os responsáveis</SelectItem>
                    <SelectItem value="none">Sem responsável</SelectItem>
                    {users.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Período</span>
                <Select
                  value={draft.period}
                  onValueChange={(value) => updateDraft("period", (value as PeriodFilter) ?? "all")}
                >
                  <SelectTrigger className="h-8 w-full" aria-label="Período" data-testid="gantt-period">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todo o período</SelectItem>
                    <SelectItem value="overdue">Atrasados</SelectItem>
                    <SelectItem value="today">Hoje</SelectItem>
                    <SelectItem value="next7">Próximos 7 dias</SelectItem>
                    <SelectItem value="next30">Próximos 30 dias</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {activeChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-3">
              <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">Filtros ativos</span>
              {activeChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={() => removeFilter(chip.key)}
                  className="inline-flex max-w-[220px] items-center gap-1 rounded-full border border-border/70 bg-muted/40 px-2 py-0.5 text-[11px] transition-colors hover:bg-muted"
                  aria-label={`Remover filtro ${chip.label}`}
                >
                  <span className="truncate">{chip.label}</span>
                  <X className="size-3 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <Card className="border-border/60">
          <CardContent className="p-0">
            <EmptyState
              icon="search"
              title="Nenhum item corresponde aos filtros"
              description="Ajuste ou limpe os filtros para voltar a visualizar o cronograma completo."
              action={
                <Button size="sm" onClick={clearFilters}>
                  <X className="size-3.5" />
                  Limpar filtros
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : scheduled.length === 0 ? (
        <>
          <Card className="border-border/60">
            <CardContent className="p-0">
              <EmptyState
                icon="calendar"
                title="Nenhum item com datas definidas"
                description={`Encontramos ${stats.undated} ${stats.undated === 1 ? "item" : "itens"} com os filtros atuais, mas nenhum tem data de início ou término. Adicione datas para planejá-los na linha do tempo.`}
                action={
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button size="sm" variant="outline" render={<Link href="/projects" />}>
                      Ver projetos
                    </Button>
                    <Button size="sm" variant="outline" render={<Link href="/bugs" />}>
                      Ver bugs
                    </Button>
                    <Button size="sm" render={<Link href="/tasks" />}>
                      Ver tarefas
                    </Button>
                  </div>
                }
              />
            </CardContent>
          </Card>
          {undated.length > 0 && (
            <Card className="border-border/60">
              <CardContent className="p-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Info className="size-3.5" />
                  <span>
                    <strong className="text-foreground">{undated.length}</strong>{" "}
                    {undated.length === 1 ? "item sem data" : "itens sem datas"}.
                  </span>
                  <span className="text-muted-foreground/60">Abra o item para informar o período.</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {undated.map((item) => (
                    <Link
                      key={item.id}
                      href={item.href}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/70 bg-muted/30 px-2 py-1 text-[11px] transition-colors hover:bg-muted"
                    >
                      <span className={cn("size-1.5 rounded-full", TYPE_META[item.type].dot)} />
                      <span className="truncate">{item.title}</span>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <>
          <Card className="border-border/60">
            <div className="flex flex-wrap items-center gap-2 border-b border-border/60 p-2.5">
              <div className="mr-auto min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold">Linha do tempo</span>
                  <Badge variant="secondary" className="h-4 px-1.5 text-[9px]">
                    {stats.visible} de {stats.scheduled} no período
                  </Badge>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-muted-foreground" data-testid="gantt-range-label">
                  {rangeWindow.rangeLabel}
                </p>
              </div>

              <div className="flex items-center gap-0.5 rounded-lg border border-border/70 p-0.5">
                {(["day", "week", "month"] as const).map((option) => (
                  <Button
                    key={option}
                    size="xs"
                    variant={view === option ? "default" : "ghost"}
                    onClick={() => setView(option)}
                    data-testid={`gantt-view-${option}`}
                    className="h-6 px-2"
                  >
                    {VIEW_CONFIG[option].label}
                  </Button>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => navigate(-1)}
                  aria-label="Período anterior"
                  data-testid="gantt-prev"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button variant="outline" size="sm" onClick={goToday} data-testid="gantt-today">
                  <CalendarDays className="size-3.5" />
                  Hoje
                </Button>
                <Button
                  variant="outline"
                  size="icon-sm"
                  onClick={() => navigate(1)}
                  aria-label="Próximo período"
                  data-testid="gantt-next"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>

              <div className="flex items-center gap-0.5 rounded-lg border border-border/70 p-0.5">
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => zoomBy(-1)}
                  aria-label="Diminuir escala"
                  disabled={zoom === ZOOM_STEPS[0]}
                >
                  <Minus className="size-3.5" />
                </Button>
                <span className="w-9 text-center text-[10px] text-muted-foreground">{Math.round(zoom * 100)}%</span>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => zoomBy(1)}
                  aria-label="Aumentar escala"
                  disabled={zoom === ZOOM_STEPS[ZOOM_STEPS.length - 1]}
                >
                  <Plus className="size-3.5" />
                </Button>
              </div>

              <Button variant="outline" size="sm" onClick={fitToContent} data-testid="gantt-fit">
                <Maximize2 className="size-3.5" />
                <span className="hidden sm:inline">Ajustar</span>
              </Button>

              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleAllGroups}
                aria-label={allCollapsed ? "Expandir todos os grupos" : "Recolher todos os grupos"}
                disabled={groups.length === 0}
              >
                {allCollapsed ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />}
              </Button>
            </div>

            {stats.scheduled > stats.visible && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-border/60 bg-muted/20 px-3 py-1.5 text-[11px] text-muted-foreground">
                <Info className="size-3.5" />
                <span>
                  {stats.scheduled - stats.visible} {stats.scheduled - stats.visible === 1 ? "item está" : "itens estão"} fora
                  do período visível.
                </span>
                <button type="button" onClick={fitToContent} className="font-medium text-primary hover:underline">
                  Ajustar ao conteúdo
                </button>
              </div>
            )}

            <GanttTimeline
              groups={groups}
              window={rangeWindow}
              columns={columns}
              bands={bands}
              todayKey={todayKey}
              view={view}
              collapsed={collapsed}
              onToggleGroup={toggleGroup}
              onSelectItem={(item) => setSelectedId(item.id)}
              selectedId={selectedId}
              dependencies={dependencies}
              scrollRef={scrollRef}
              scheduledCount={stats.scheduled}
              onToday={goToday}
              onFit={fitToContent}
            />

            <Legend />
          </Card>

          {undated.length > 0 && (
            <Card className="border-border/60">
              <CardContent className="p-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Info className="size-3.5" />
                  <span>
                    <strong className="text-foreground">{undated.length}</strong>{" "}
                    {undated.length === 1 ? "item sem datas não aparece" : "itens sem datas não aparecem"} na timeline.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowUndated((current) => !current)}
                    className="ml-auto font-medium text-primary hover:underline"
                    data-testid="gantt-undated-toggle"
                  >
                    {undatedOpen ? "Ocultar" : "Ver itens"}
                  </button>
                </div>
                {undatedOpen && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {undated.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/70 bg-muted/30 px-2 py-1 text-[11px] transition-colors hover:bg-muted"
                      >
                        <span className={cn("size-1.5 rounded-full", TYPE_META[item.type].dot)} />
                        <span className="truncate">{item.title}</span>
                        <span className="text-muted-foreground">· {TYPE_META[item.type].shortLabel}</span>
                      </Link>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-[11px] text-muted-foreground">
                  Adicione datas de início ou término em projetos, milestones, bugs e tarefas para planejá-los aqui.
                </p>
              </CardContent>
            </Card>
          )}
        </>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <GripVertical className="size-3.5" />
        Arraste a barra inferior da timeline para navegar horizontalmente. Clique em um item para ver os detalhes.
      </p>

      <GanttDetailSheet
        item={selectedItem}
        items={items}
        dependencies={dependencies}
        todayKey={todayKey}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}
