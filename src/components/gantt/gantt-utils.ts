import type { GanttItem, GanttItemType, GanttView } from "./types";

export const DAY_MS = 86_400_000;

const shortDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});
const longDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const monthShortFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "short",
  timeZone: "UTC",
});
const monthLongFormatter = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  timeZone: "UTC",
});

export function toUtcMs(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return Date.UTC(year, (month ?? 1) - 1, day ?? 1);
}

export function toDateKey(ms: number) {
  const date = new Date(ms);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function addDaysKey(dateKey: string, days: number) {
  return toDateKey(toUtcMs(dateKey) + days * DAY_MS);
}

export function addMonthsKey(dateKey: string, months: number) {
  const date = new Date(toUtcMs(dateKey));
  date.setUTCMonth(date.getUTCMonth() + months);
  return toDateKey(date.getTime());
}

export function startOfWeekKey(dateKey: string) {
  const ms = toUtcMs(dateKey);
  const weekday = new Date(ms).getUTCDay();
  return toDateKey(ms - ((weekday + 6) % 7) * DAY_MS);
}

export function startOfMonthKey(dateKey: string) {
  return `${dateKey.slice(0, 7)}-01`;
}

export function startOfYearKey(dateKey: string) {
  return `${dateKey.slice(0, 4)}-01-01`;
}

export function diffDays(fromKey: string, toKey: string) {
  return Math.round((toUtcMs(toKey) - toUtcMs(fromKey)) / DAY_MS);
}

export function formatShortDate(dateKey: string | null) {
  if (!dateKey) return "Sem data";
  return shortDateFormatter.format(new Date(toUtcMs(dateKey)));
}

export function formatLongDate(dateKey: string | null) {
  if (!dateKey) return "Sem data";
  return longDateFormatter.format(new Date(toUtcMs(dateKey)));
}

export function formatMonthShort(dateKey: string) {
  return monthShortFormatter.format(new Date(toUtcMs(dateKey))).replace(".", "");
}

export function formatMonthLong(dateKey: string) {
  return monthLongFormatter.format(new Date(toUtcMs(dateKey)));
}

export function formatWeekday(dateKey: string) {
  return weekdayFormatter.format(new Date(toUtcMs(dateKey))).replace(".", "");
}

export function formatDateRange(start: string | null, end: string | null) {
  if (!start && !end) return "Sem datas";
  const from = start ?? end!;
  const to = end ?? start!;
  if (from === to) return formatShortDate(from);
  return `${formatShortDate(from)} → ${formatShortDate(to)}`;
}

export function formatRangeLabel(start: string, endExclusive: string) {
  return `${formatLongDate(start)} — ${formatLongDate(addDaysKey(endExclusive, -1))}`;
}

export const VIEW_CONFIG: Record<GanttView, { windowDays: number; pxPerDay: number; stepDays: number; label: string }> = {
  day: { windowDays: 28, pxPerDay: 38, stepDays: 7, label: "Dia" },
  week: { windowDays: 112, pxPerDay: 13, stepDays: 28, label: "Semana" },
  month: { windowDays: 365, pxPerDay: 4.8, stepDays: 90, label: "Mês" },
};

export type GanttWindow = {
  view: GanttView;
  start: string;
  endExclusive: string;
  startMs: number;
  endMs: number;
  totalDays: number;
  pxPerDay: number;
  totalWidth: number;
  todayX: number | null;
  rangeLabel: string;
};

export function buildWindow(view: GanttView, anchor: string, zoom: number, todayKey: string): GanttWindow {
  let start: string;
  let endExclusive: string;

  if (view === "day") {
    start = addDaysKey(anchor, -14);
    endExclusive = addDaysKey(start, 28);
  } else if (view === "week") {
    start = startOfWeekKey(addDaysKey(anchor, -56));
    endExclusive = addDaysKey(start, 112);
  } else {
    start = startOfMonthKey(addMonthsKey(anchor, -6));
    endExclusive = addMonthsKey(start, 12);
  }

  const startMs = toUtcMs(start);
  const endMs = toUtcMs(endExclusive);
  const totalDays = Math.round((endMs - startMs) / DAY_MS);
  const pxPerDay = VIEW_CONFIG[view].pxPerDay * zoom;
  const totalWidth = totalDays * pxPerDay;
  const todayMs = toUtcMs(todayKey);
  const todayX = todayMs >= startMs && todayMs < endMs ? ((todayMs - startMs) / DAY_MS) * pxPerDay : null;

  return {
    view,
    start,
    endExclusive,
    startMs,
    endMs,
    totalDays,
    pxPerDay,
    totalWidth,
    todayX,
    rangeLabel: formatRangeLabel(start, endExclusive),
  };
}

export type GanttColumn = {
  key: string;
  startMs: number;
  endMs: number;
  x: number;
  width: number;
  label: string;
  sublabel: string;
  isWeekend: boolean;
  isToday: boolean;
};

export type GanttBand = {
  key: string;
  label: string;
  x: number;
  width: number;
};

export function buildColumns(window: GanttWindow, todayKey: string): { columns: GanttColumn[]; bands: GanttBand[] } {
  const todayMs = toUtcMs(todayKey);
  const columns: GanttColumn[] = [];

  if (window.view === "day") {
    for (let ms = window.startMs; ms < window.endMs; ms += DAY_MS) {
      const key = toDateKey(ms);
      const x = ((ms - window.startMs) / DAY_MS) * window.pxPerDay;
      const weekday = new Date(ms).getUTCDay();
      columns.push({
        key,
        startMs: ms,
        endMs: ms + DAY_MS,
        x,
        width: window.pxPerDay,
        label: String(new Date(ms).getUTCDate()).padStart(2, "0"),
        sublabel: formatWeekday(key),
        isWeekend: weekday === 0 || weekday === 6,
        isToday: ms === todayMs,
      });
    }
  } else if (window.view === "week") {
    for (let ms = window.startMs; ms < window.endMs; ms += 7 * DAY_MS) {
      const key = toDateKey(ms);
      const x = ((ms - window.startMs) / DAY_MS) * window.pxPerDay;
      const endMs = Math.min(ms + 7 * DAY_MS, window.endMs);
      const lastKey = toDateKey(endMs - DAY_MS);
      const sameMonth = key.slice(0, 7) === lastKey.slice(0, 7);
      columns.push({
        key,
        startMs: ms,
        endMs,
        x,
        width: ((endMs - ms) / DAY_MS) * window.pxPerDay,
        label: sameMonth ? `${new Date(ms).getUTCDate()}–${new Date(endMs - DAY_MS).getUTCDate()}` : formatShortDate(key),
        sublabel: formatMonthShort(key),
        isWeekend: false,
        isToday: todayMs >= ms && todayMs < endMs,
      });
    }
  } else {
    let cursor = window.startMs;
    while (cursor < window.endMs) {
      const date = new Date(cursor);
      const next = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
      const endMs = Math.min(next, window.endMs);
      const key = toDateKey(cursor);
      const x = ((cursor - window.startMs) / DAY_MS) * window.pxPerDay;
      columns.push({
        key,
        startMs: cursor,
        endMs,
        x,
        width: ((endMs - cursor) / DAY_MS) * window.pxPerDay,
        label: formatMonthShort(key),
        sublabel: String(date.getUTCFullYear()),
        isWeekend: false,
        isToday: todayMs >= cursor && todayMs < endMs,
      });
      cursor = next;
    }
  }

  const bands: GanttBand[] = [];
  for (const column of columns) {
    const bandKey = window.view === "month" ? column.key.slice(0, 4) : column.key.slice(0, 7);
    const last = bands[bands.length - 1];
    if (last && last.key === bandKey) {
      last.width += column.width;
    } else {
      bands.push({
        key: bandKey,
        label: window.view === "month" ? bandKey : formatMonthLong(`${bandKey}-01`),
        x: column.x,
        width: column.width,
      });
    }
  }

  return { columns, bands };
}

export function getItemDates(item: GanttItem) {
  const start = item.start ?? item.end;
  const end = item.end ?? item.start;
  if (!start || !end) return null;
  const startMs = Math.min(toUtcMs(start), toUtcMs(end));
  const endMs = Math.max(toUtcMs(start), toUtcMs(end));
  return { start: toDateKey(startMs), end: toDateKey(endMs), startMs, endMs };
}

export function itemOverlapsWindow(item: GanttItem, window: GanttWindow) {
  const dates = getItemDates(item);
  if (!dates) return false;
  return dates.endMs + DAY_MS > window.startMs && dates.startMs < window.endMs;
}

export function itemOverlapsRange(item: GanttItem, fromKey: string, toKey: string) {
  const dates = getItemDates(item);
  if (!dates) return false;
  return dates.endMs + DAY_MS > toUtcMs(fromKey) && dates.startMs <= toUtcMs(toKey);
}

export function isCompletedStatus(status: string) {
  return status === "CONCLUIDA" || status === "COMPLETED";
}

export function isCanceledStatus(status: string) {
  return status === "CANCELADA" || status === "CANCELLED" || status === "ARCHIVED" || status === "archived";
}

export function isInProgressStatus(status: string) {
  return status === "EM_ANDAMENTO" || status === "EM_REVISAO" || status === "ATIVA" || status === "active" || status === "IN_PROGRESS";
}

export function isOverdue(item: GanttItem, todayKey: string) {
  const dates = getItemDates(item);
  if (!dates) return false;
  if (isCompletedStatus(item.status) || isCanceledStatus(item.status)) return false;
  return dates.endMs < toUtcMs(todayKey);
}

export function isDueSoon(item: GanttItem, todayKey: string, days = 3) {
  const dates = getItemDates(item);
  if (!dates) return false;
  if (isCompletedStatus(item.status) || isCanceledStatus(item.status)) return false;
  const todayMs = toUtcMs(todayKey);
  return dates.endMs >= todayMs && dates.endMs <= todayMs + days * DAY_MS;
}

export const TYPE_META: Record<
  GanttItemType,
  {
    label: string;
    shortLabel: string;
    dot: string;
    soft: string;
    strong: string;
    border: string;
    text: string;
  }
> = {
  MILESTONE: {
    label: "Milestone",
    shortLabel: "Milestone",
    dot: "bg-amber-500",
    soft: "bg-amber-500/18",
    strong: "bg-amber-500/80",
    border: "border-amber-500/40",
    text: "text-amber-700 dark:text-amber-300",
  },
  DEMAND: {
    label: "Bug",
    shortLabel: "Bug",
    dot: "bg-violet-500",
    soft: "bg-violet-500/18",
    strong: "bg-violet-500/80",
    border: "border-violet-500/40",
    text: "text-violet-700 dark:text-violet-300",
  },
  TASK: {
    label: "Tarefa",
    shortLabel: "Tarefa",
    dot: "bg-sky-500",
    soft: "bg-sky-500/18",
    strong: "bg-sky-500/80",
    border: "border-sky-500/40",
    text: "text-sky-700 dark:text-sky-300",
  },
  STAGE: {
    label: "Etapa",
    shortLabel: "Etapa",
    dot: "bg-teal-500",
    soft: "bg-teal-500/18",
    strong: "bg-teal-500/80",
    border: "border-teal-500/40",
    text: "text-teal-700 dark:text-teal-300",
  },
};

export const TYPE_ORDER: Record<GanttItemType, number> = {
  MILESTONE: 0,
  DEMAND: 1,
  TASK: 2,
  STAGE: 3,
};

export const STATUS_META: Record<string, { label: string; dot: string; text: string }> = {
  BACKLOG: { label: "Backlog", dot: "bg-slate-400", text: "text-slate-600 dark:text-slate-300" },
  A_FAZER: { label: "A fazer", dot: "bg-sky-500", text: "text-sky-600 dark:text-sky-300" },
  EM_ANDAMENTO: { label: "Em andamento", dot: "bg-blue-500", text: "text-blue-600 dark:text-blue-300" },
  EM_REVISAO: { label: "Em revisão", dot: "bg-violet-500", text: "text-violet-600 dark:text-violet-300" },
  CONCLUIDA: { label: "Concluída", dot: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-300" },
  CANCELADA: { label: "Cancelada", dot: "bg-muted-foreground/50", text: "text-muted-foreground" },
  PLANEJADA: { label: "Planejada", dot: "bg-slate-400", text: "text-slate-600 dark:text-slate-300" },
  ATIVA: { label: "Ativa", dot: "bg-blue-500", text: "text-blue-600 dark:text-blue-300" },
  not_started: { label: "Não iniciado", dot: "bg-slate-400", text: "text-slate-600 dark:text-slate-300" },
  active: { label: "Em andamento", dot: "bg-blue-500", text: "text-blue-600 dark:text-blue-300" },
  paused: { label: "Pausado", dot: "bg-amber-500", text: "text-amber-600 dark:text-amber-300" },
  completed: { label: "Concluído", dot: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-300" },
  archived: { label: "Arquivado", dot: "bg-muted-foreground/50", text: "text-muted-foreground" },
};

export function statusMeta(status: string) {
  return STATUS_META[status] ?? { label: status, dot: "bg-muted-foreground/50", text: "text-muted-foreground" };
}

export const PRIORITY_META: Record<string, { label: string; dot: string; text: string; badge: string }> = {
  BAIXA: { label: "Baixa", dot: "bg-slate-400", text: "text-slate-600 dark:text-slate-300", badge: "border-slate-400/30 bg-slate-400/10" },
  MEDIA: { label: "Média", dot: "bg-amber-500", text: "text-amber-600 dark:text-amber-300", badge: "border-amber-500/30 bg-amber-500/10" },
  ALTA: { label: "Alta", dot: "bg-orange-500", text: "text-orange-600 dark:text-orange-300", badge: "border-orange-500/30 bg-orange-500/10" },
  CRITICA: { label: "Crítica", dot: "bg-red-500", text: "text-red-600 dark:text-red-300", badge: "border-red-500/30 bg-red-500/10" },
};

export function priorityMeta(priority: string | null) {
  if (!priority) return null;
  return PRIORITY_META[priority] ?? { label: priority, dot: "bg-muted-foreground/50", text: "text-muted-foreground", badge: "border-border bg-muted/40" };
}

export const PROJECT_ACCENTS = [
  {
    dot: "bg-sky-500",
    bar: "bg-sky-500/20",
    fill: "bg-sky-500/55",
    border: "border-sky-500/35",
    text: "text-sky-700 dark:text-sky-300",
  },
  {
    dot: "bg-violet-500",
    bar: "bg-violet-500/20",
    fill: "bg-violet-500/55",
    border: "border-violet-500/35",
    text: "text-violet-700 dark:text-violet-300",
  },
  {
    dot: "bg-emerald-500",
    bar: "bg-emerald-500/20",
    fill: "bg-emerald-500/55",
    border: "border-emerald-500/35",
    text: "text-emerald-700 dark:text-emerald-300",
  },
  {
    dot: "bg-amber-500",
    bar: "bg-amber-500/20",
    fill: "bg-amber-500/55",
    border: "border-amber-500/35",
    text: "text-amber-700 dark:text-amber-300",
  },
  {
    dot: "bg-rose-500",
    bar: "bg-rose-500/20",
    fill: "bg-rose-500/55",
    border: "border-rose-500/35",
    text: "text-rose-700 dark:text-rose-300",
  },
  {
    dot: "bg-cyan-500",
    bar: "bg-cyan-500/20",
    fill: "bg-cyan-500/55",
    border: "border-cyan-500/35",
    text: "text-cyan-700 dark:text-cyan-300",
  },
  {
    dot: "bg-fuchsia-500",
    bar: "bg-fuchsia-500/20",
    fill: "bg-fuchsia-500/55",
    border: "border-fuchsia-500/35",
    text: "text-fuchsia-700 dark:text-fuchsia-300",
  },
  {
    dot: "bg-teal-500",
    bar: "bg-teal-500/20",
    fill: "bg-teal-500/55",
    border: "border-teal-500/35",
    text: "text-teal-700 dark:text-teal-300",
  },
];

export function projectAccent(id: string | null) {
  if (!id) {
    return {
      dot: "bg-muted-foreground/40",
      bar: "bg-muted/30",
      fill: "bg-muted-foreground/30",
      border: "border-border",
      text: "text-muted-foreground",
    };
  }
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 31 + id.charCodeAt(index)) | 0;
  }
  return PROJECT_ACCENTS[Math.abs(hash) % PROJECT_ACCENTS.length];
}

export const DEPENDENCY_TYPE_LABEL: Record<string, string> = {
  FINISH_TO_START: "Fim → início",
  START_TO_START: "Início → início",
  FINISH_TO_FINISH: "Fim → fim",
  START_TO_FINISH: "Início → fim",
};
