"use client";

import {
  AlertTriangle,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Layers,
  ListTodo,
  Maximize2,
  RotateCcw,
} from "lucide-react";
import type { RefObject } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { GanttDependency, GanttItem, GanttProject, GanttView } from "./types";
import {
  DAY_MS,
  TYPE_META,
  formatDateRange,
  getItemDates,
  isCanceledStatus,
  isCompletedStatus,
  isOverdue,
  priorityMeta,
  projectAccent,
  statusMeta,
  toUtcMs,
  type GanttBand,
  type GanttColumn,
  type GanttWindow,
} from "./gantt-utils";

export type TimelineGroup = {
  key: string;
  project: GanttProject | null;
  items: GanttItem[];
};

type ItemGeometry = {
  point: boolean;
  left: number;
  width: number;
  pointX: number;
  clippedStart: boolean;
  clippedEnd: boolean;
};

type TimelineRow =
  | { kind: "group"; key: string; project: GanttProject | null; items: GanttItem[]; top: number; height: number }
  | {
      kind: "item";
      item: GanttItem;
      groupKey: string;
      top: number;
      height: number;
      geometry: ItemGeometry;
    };

const GROUP_HEIGHT = 44;
const ITEM_HEIGHT = 56;

function isPointItem(item: GanttItem, startMs: number, endMs: number) {
  return item.type === "DEMAND" || startMs === endMs;
}

function buildGeometry(item: GanttItem, window: GanttWindow): ItemGeometry | null {
  const dates = getItemDates(item);
  if (!dates) return null;
  const startMs = Math.max(dates.startMs, window.startMs);
  const endMs = Math.min(dates.endMs + DAY_MS, window.endMs);
  if (endMs <= startMs) return null;
  const point = isPointItem(item, dates.startMs, dates.endMs);
  const left = ((startMs - window.startMs) / DAY_MS) * window.pxPerDay;
  const width = Math.max(7, ((endMs - startMs) / DAY_MS) * window.pxPerDay);
  const pointX = ((dates.startMs - window.startMs) / DAY_MS) * window.pxPerDay + window.pxPerDay / 2;
  return {
    point,
    left: Math.max(0, left),
    width,
    pointX,
    clippedStart: dates.startMs < window.startMs,
    clippedEnd: dates.endMs + DAY_MS > window.endMs,
  };
}

function dependencyAnchor(geometry: ItemGeometry, type: string, side: "from" | "to") {
  const startX = geometry.point ? geometry.pointX : geometry.left;
  const endX = geometry.point ? geometry.pointX : geometry.left + geometry.width;
  if (side === "from") {
    return type === "START_TO_START" || type === "START_TO_FINISH" ? startX : endX;
  }
  return type === "FINISH_TO_FINISH" || type === "START_TO_FINISH" ? endX : startX;
}

function typeIcon(type: GanttItem["type"]) {
  if (type === "MILESTONE") return Flag;
  if (type === "DEMAND") return Layers;
  return ListTodo;
}

function itemTone(item: GanttItem) {
  const type = TYPE_META[item.type];
  if (isCanceledStatus(item.status)) {
    return {
      soft: "bg-muted-foreground/10",
      strong: "bg-muted-foreground/30",
      border: "border-muted-foreground/25",
      text: "text-muted-foreground",
    };
  }
  if (isCompletedStatus(item.status)) {
    return {
      soft: "bg-emerald-500/18",
      strong: "bg-emerald-500/70",
      border: "border-emerald-500/40",
      text: "text-emerald-700 dark:text-emerald-300",
    };
  }
  return type;
}

function ProjectSpan({ project, window }: { project: GanttProject; window: GanttWindow }) {
  const start = project.start ?? project.end;
  const end = project.end ?? project.start;
  if (!start || !end) {
    return (
      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
        Sem período definido
      </span>
    );
  }
  const startMs = Math.min(toUtcMs(start), toUtcMs(end));
  const endMs = Math.max(toUtcMs(start), toUtcMs(end)) + DAY_MS;
  if (endMs <= window.startMs || startMs >= window.endMs) return null;
  const left = Math.max(0, ((Math.max(startMs, window.startMs) - window.startMs) / DAY_MS) * window.pxPerDay);
  const right = Math.min(window.totalWidth, ((Math.min(endMs, window.endMs) - window.startMs) / DAY_MS) * window.pxPerDay);
  const width = Math.max(7, right - left);
  const accent = projectAccent(project.id);
  const progress = Math.max(0, Math.min(100, project.progress));

  return (
    <div
      className={cn("absolute top-1/2 h-3 -translate-y-1/2 overflow-hidden rounded-full border", accent.border)}
      style={{ left, width }}
      aria-label={`Período do projeto ${project.name}, ${progress}% concluído`}
    >
      <div className={cn("absolute inset-0", accent.bar)} />
      <div className={cn("absolute inset-y-0 left-0", accent.fill)} style={{ width: `${progress}%` }} />
      {width > 130 && (
        <span className="relative z-10 flex h-full items-center px-2 text-[9px] font-medium text-foreground/75">
          {progress}% do projeto
        </span>
      )}
    </div>
  );
}

function ItemBar({
  item,
  geometry,
  onSelect,
  selected,
  todayKey,
}: {
  item: GanttItem;
  geometry: ItemGeometry;
  onSelect: (item: GanttItem) => void;
  selected: boolean;
  todayKey: string;
}) {
  const tone = itemTone(item);
  const meta = TYPE_META[item.type];
  const status = statusMeta(item.status);
  const overdue = isOverdue(item, todayKey);
  const completed = isCompletedStatus(item.status);
  const progress = item.progress ?? (completed ? 100 : 0);
  const dates = formatDateRange(item.start, item.end);

  if (geometry.point) {
    return (
      <button
        type="button"
        onClick={() => onSelect(item)}
        className={cn(
          "absolute top-1/2 z-20 flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          selected && "bg-muted",
        )}
        style={{ left: geometry.pointX }}
        data-testid={`gantt-item-${item.id}`}
        data-overdue={overdue ? "true" : undefined}
        aria-label={`${item.title}: ${meta.label}, ${status.label}, ${dates}`}
      >
        <span
          className={cn(
            "size-3 rotate-45 rounded-[2px] border shadow-sm",
            tone.strong,
            tone.border,
            overdue && "ring-2 ring-red-500/60",
            completed && "ring-1 ring-emerald-600/40",
          )}
        />
        {selected && <span className="absolute inset-0 rounded-full ring-2 ring-primary" />}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onSelect(item)}
      className={cn(
        "absolute top-1/2 z-20 flex h-5 -translate-y-1/2 items-center overflow-hidden rounded-md border text-left transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        tone.border,
        overdue && "ring-1 ring-red-500/60",
        selected && "ring-2 ring-primary ring-offset-1 ring-offset-background",
      )}
      style={{ left: geometry.left, width: geometry.width }}
      data-testid={`gantt-item-${item.id}`}
      data-overdue={overdue ? "true" : undefined}
      aria-label={`${item.title}: ${meta.label}, ${status.label}, ${dates}`}
    >
      <span className={cn("absolute inset-0", tone.soft)} />
      <span className={cn("absolute inset-y-0 left-0", tone.strong)} style={{ width: `${progress}%` }} />
      {geometry.clippedStart && <ChevronLeft className="relative z-10 ml-0.5 size-3 text-foreground/70" />}
      <span className="relative z-10 flex min-w-0 flex-1 items-center justify-end gap-1 px-1">
        {overdue && <AlertTriangle className="size-3 text-red-700 dark:text-red-200" />}
        {completed && <Check className="size-3 text-white drop-shadow-sm" />}
      </span>
      {geometry.clippedEnd && <ChevronRight className="relative z-10 mr-0.5 size-3 text-foreground/70" />}
    </button>
  );
}

export function GanttTimeline({
  groups,
  window,
  columns,
  bands,
  todayKey,
  view,
  collapsed,
  onToggleGroup,
  onSelectItem,
  selectedId,
  dependencies,
  scrollRef,
  scheduledCount,
  onToday,
  onFit,
}: {
  groups: TimelineGroup[];
  window: GanttWindow;
  columns: GanttColumn[];
  bands: GanttBand[];
  todayKey: string;
  view: GanttView;
  collapsed: Set<string>;
  onToggleGroup: (key: string) => void;
  onSelectItem: (item: GanttItem) => void;
  selectedId: string | null;
  dependencies: GanttDependency[];
  scrollRef: RefObject<HTMLDivElement | null>;
  scheduledCount: number;
  onToday: () => void;
  onFit: () => void;
}) {
  const rows: TimelineRow[] = [];
  let top = 0;

  for (const group of groups) {
    rows.push({
      kind: "group",
      key: group.key,
      project: group.project,
      items: group.items,
      top,
      height: GROUP_HEIGHT,
    });
    top += GROUP_HEIGHT;
    if (collapsed.has(group.key)) continue;
    for (const item of group.items) {
      const geometry = buildGeometry(item, window);
      if (!geometry) continue;
      rows.push({ kind: "item", item, groupKey: group.key, top, height: ITEM_HEIGHT, geometry });
      top += ITEM_HEIGHT;
    }
  }

  const totalHeight = top;
  const itemRows = new Map<string, Extract<TimelineRow, { kind: "item" }>>();
  for (const row of rows) {
    if (row.kind === "item") itemRows.set(row.item.id, row);
  }

  const dependencyPaths: {
    id: string;
    path: string;
    startX: number;
    startY: number;
    active: boolean;
  }[] = [];

  for (const dependency of dependencies) {
    const from = itemRows.get(dependency.fromTaskId);
    const to = itemRows.get(dependency.toTaskId);
    if (!from || !to) continue;
    const fromX = Math.max(0, Math.min(window.totalWidth, dependencyAnchor(from.geometry, dependency.type, "from")));
    const toX = Math.max(
      0,
      Math.min(window.totalWidth, dependencyAnchor(to.geometry, dependency.type, "to") + dependency.lagDays * window.pxPerDay),
    );
    const startY = from.top + from.height / 2;
    const endY = to.top + to.height / 2;
    const middleX = fromX + (toX >= fromX ? 10 : -10);
    dependencyPaths.push({
      id: dependency.id,
      path: `M ${fromX} ${startY} H ${middleX} V ${endY} H ${toX}`,
      startX: fromX,
      startY,
      active: Boolean(selectedId && (dependency.fromTaskId === selectedId || dependency.toTaskId === selectedId)),
    });
  }

  const visibleCount = groups.reduce((total, group) => total + group.items.length, 0);

  if (visibleCount === 0) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 px-6 py-10 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-muted/60 text-muted-foreground/70">
          <CalendarRange className="size-6" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-medium">Nenhum item no período exibido</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            {scheduledCount > 0
              ? `Existem ${scheduledCount} ${scheduledCount === 1 ? "item" : "itens"} com datas em outros períodos. Navegue, volte para hoje ou ajuste a visualização.`
              : "Ajuste os filtros ou adicione datas aos itens para montar o cronograma."}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button size="sm" onClick={onToday}>
            <RotateCcw className="size-3.5" />
            Ir para hoje
          </Button>
          <Button size="sm" variant="outline" onClick={onFit}>
            <Maximize2 className="size-3.5" />
            Ajustar ao conteúdo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={scrollRef}
      className="relative max-h-[62dvh] min-h-[320px] overflow-auto overscroll-x-contain md:max-h-[calc(100dvh-19rem)]"
      tabIndex={0}
      role="region"
      aria-label="Linha do tempo do cronograma. Use as setas para rolar horizontalmente."
      data-testid="gantt-timeline"
      data-view={view}
    >
      <div className="[--gantt-side:13rem] sm:[--gantt-side:16rem] lg:[--gantt-side:18rem]">
        <div
          className="relative"
          style={{ width: `calc(var(--gantt-side) + ${window.totalWidth}px)` }}
        >
          <div className="sticky top-0 z-30 flex bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
            <div className="sticky left-0 z-40 flex h-14 w-[var(--gantt-side)] shrink-0 flex-col justify-center gap-0.5 border-r border-b border-border/60 bg-card px-3">
              <span className="text-[11px] font-semibold">Item</span>
              <span className="text-[10px] text-muted-foreground">{visibleCount} no período</span>
            </div>
            <div
              className="relative h-14 shrink-0 border-b border-border/60"
              style={{ width: window.totalWidth }}
            >
              <div className="flex h-7 border-b border-border/40">
                {bands.map((band) => (
                  <div
                    key={`${band.key}-${band.x}`}
                    className="flex items-center border-l border-border/40 px-2 text-[10px] font-medium text-muted-foreground first:border-l-0"
                    style={{ width: band.width }}
                  >
                    <span className="truncate">{band.label}</span>
                  </div>
                ))}
              </div>
              <div className="flex h-7">
                {columns.map((column) => (
                  <div
                    key={column.key}
                    className={cn(
                      "flex flex-col items-center justify-center border-l border-border/30 text-[10px] leading-none first:border-l-0",
                      column.isToday
                        ? "bg-primary/10 text-primary"
                        : column.isWeekend
                          ? "bg-muted/35 text-muted-foreground"
                          : "text-muted-foreground",
                    )}
                    style={{ width: column.width }}
                  >
                    <span className="font-medium">{column.label}</span>
                    {column.sublabel && <span className="mt-0.5 text-[9px] text-muted-foreground">{column.sublabel}</span>}
                  </div>
                ))}
              </div>
              {window.todayX !== null && (
                <div
                  className="absolute bottom-0 z-10 -translate-x-1/2 translate-y-1/2 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-semibold text-primary-foreground shadow-sm"
                  style={{ left: window.todayX }}
                  data-testid="gantt-today-badge"
                >
                  Hoje
                </div>
              )}
            </div>
          </div>

          <div className="relative" style={{ minHeight: totalHeight }}>
            <div
              className="pointer-events-none absolute inset-y-0 z-0"
              style={{ left: "var(--gantt-side)", width: window.totalWidth }}
            >
              {columns.map((column) => (
                <div
                  key={column.key}
                  className={cn(
                    "absolute inset-y-0 border-l border-border/35 first:border-l-0",
                    column.isWeekend && "bg-muted/25",
                  )}
                  style={{ left: column.x, width: column.width }}
                />
              ))}
            </div>

            {window.todayX !== null && (
              <div
                className="pointer-events-none absolute inset-y-0 z-0 w-px bg-primary/45"
                style={{ left: `calc(var(--gantt-side) + ${window.todayX}px)` }}
                data-testid="gantt-today-line"
              />
            )}

            {dependencyPaths.length > 0 && (
              <svg
                className="pointer-events-none absolute top-0 z-0"
                style={{ left: "var(--gantt-side)", width: window.totalWidth, height: totalHeight }}
                viewBox={`0 0 ${window.totalWidth} ${totalHeight}`}
                aria-hidden="true"
              >
                <defs>
                  <marker id="gantt-dependency-arrow" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
                    <path d="M0,0 L5,2.5 L0,5 Z" className="fill-muted-foreground/55" />
                  </marker>
                  <marker id="gantt-dependency-arrow-active" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
                    <path d="M0,0 L5,2.5 L0,5 Z" className="fill-primary" />
                  </marker>
                </defs>
                {dependencyPaths.map((dependency) => (
                  <g key={dependency.id} data-testid={`gantt-dependency-${dependency.id}`}>
                    <path d={dependency.path} fill="none" strokeWidth={4} className="stroke-background" />
                    <path
                      d={dependency.path}
                      fill="none"
                      strokeWidth={dependency.active ? 1.7 : 1.1}
                      className={dependency.active ? "stroke-primary" : "stroke-muted-foreground/50"}
                      markerEnd={`url(#${dependency.active ? "gantt-dependency-arrow-active" : "gantt-dependency-arrow"})`}
                    />
                    <circle
                      cx={dependency.startX}
                      cy={dependency.startY}
                      r={2}
                      className={dependency.active ? "fill-primary" : "fill-muted-foreground/60"}
                    />
                  </g>
                ))}
              </svg>
            )}

            {rows.map((row) => {
              if (row.kind === "group") {
                const accent = projectAccent(row.project?.id ?? null);
                const collapsedGroup = collapsed.has(row.key);
                return (
                  <div
                    key={`group-${row.key}`}
                    className="relative z-10 flex border-b border-border/50 bg-muted/35"
                    style={{ height: row.height }}
                    data-testid={`gantt-group-${row.key}`}
                    data-collapsed={collapsedGroup ? "true" : "false"}
                  >
                    <div className="sticky left-0 z-20 flex w-[var(--gantt-side)] shrink-0 items-center gap-1.5 border-r border-border/60 bg-muted/45 px-2">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => onToggleGroup(row.key)}
                        aria-label={collapsedGroup ? `Expandir ${row.project?.name ?? "Sem projeto"}` : `Recolher ${row.project?.name ?? "Sem projeto"}`}
                        aria-expanded={!collapsedGroup}
                        className="shrink-0"
                      >
                        {collapsedGroup ? <ChevronRight className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                      </Button>
                      <span className={cn("size-2 shrink-0 rounded-full", accent.dot)} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{row.project?.name ?? "Sem projeto"}</p>
                        <p className="truncate text-[10px] text-muted-foreground">
                          {row.project ? `${row.project.identifier} · ` : "Itens sem vínculo · "}
                          {row.items.length} {row.items.length === 1 ? "item" : "itens"}
                        </p>
                      </div>
                      {row.project && (
                        <span className={cn("hidden shrink-0 text-[10px] font-medium sm:inline", accent.text)}>
                          {row.project.progress}%
                        </span>
                      )}
                    </div>
                    <div className="relative shrink-0" style={{ width: window.totalWidth }}>
                      {row.project ? (
                        <ProjectSpan project={row.project} window={window} />
                      ) : (
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">
                          Itens sem projeto vinculado
                        </span>
                      )}
                    </div>
                  </div>
                );
              }

              const item = row.item;
              const meta = TYPE_META[item.type];
              const status = statusMeta(item.status);
              const priority = priorityMeta(item.priority);
              const overdue = isOverdue(item, todayKey);
              const Icon = typeIcon(item.type);
              return (
                <div
                  key={`item-${item.id}`}
                  className="relative z-10 flex border-b border-border/35"
                  style={{ height: row.height }}
                  data-testid={`gantt-row-${item.id}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectItem(item)}
                    className="sticky left-0 z-20 flex w-[var(--gantt-side)] shrink-0 items-center gap-2 border-r border-border/60 bg-card px-2 text-left transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                  >
                    <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", meta.soft, meta.text)}>
                      <Icon className="size-3.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-medium">{item.title}</span>
                        {overdue && (
                          <span
                            className="inline-flex shrink-0 items-center gap-0.5 text-[9px] font-semibold uppercase tracking-wide text-red-600 dark:text-red-400"
                            data-testid={`gantt-overdue-${item.id}`}
                          >
                            <AlertTriangle className="size-2.5" />
                            Atrasado
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1 text-[10px] leading-tight text-muted-foreground">
                        <span className={cn("size-1.5 shrink-0 rounded-full", status.dot)} />
                        <span className="truncate">
                          {meta.shortLabel} · {status.label}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] leading-tight text-muted-foreground">
                        {formatDateRange(item.start, item.end)}
                        {item.assigneeName ? ` · ${item.assigneeName}` : ""}
                      </span>
                    </span>
                    {priority && (
                      <span
                        className={cn(
                          "hidden shrink-0 rounded border px-1 py-0.5 text-[9px] font-medium lg:inline",
                          priority.badge,
                          priority.text,
                        )}
                      >
                        {priority.label}
                      </span>
                    )}
                  </button>
                  <div className="relative shrink-0" style={{ width: window.totalWidth }}>
                    <ItemBar
                      item={item}
                      geometry={row.geometry}
                      onSelect={onSelectItem}
                      selected={selectedId === item.id}
                      todayKey={todayKey}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
