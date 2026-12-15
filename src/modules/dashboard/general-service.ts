import { and, asc, isNotNull, lt, ne } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, tasks } from "@/lib/db/schema";
import { getDashboardSnapshot } from "./service";
import { listCalendarEvents } from "@/modules/calendar/service";
import { getRecentActivities, type RecentActivity } from "@/modules/reports/service";
import { getActivityReportSummary, type ActivityReportSummary } from "@/modules/reports/activity-service";
import { addDaysKey, zonedDayRange } from "@/lib/calendar-time";
import { demandHref } from "@/lib/demands";
import { toDateKey } from "@/lib/dates";

export type SpaceKey = "work";

export type PendingItem = {
  id: string;
  title: string;
  space: SpaceKey;
  spaceLabel: string;
  kind: string;
  priority: "critical" | "high" | "medium" | "low";
  urgency: "overdue" | "today" | "soon" | "normal";
  date: string | null;
  href: string;
  detail?: string;
};

export type ActivityItem = RecentActivity & {
  space: SpaceKey;
  spaceLabel: string;
  dateIso: string;
};

const spaceLabels: Record<SpaceKey, string> = {
  work: "Trabalho",
};

function spaceFromEntityType(): SpaceKey {
  return "work";
}

function priorityWeight(p: PendingItem["priority"]): number {
  return { critical: 0, high: 1, medium: 2, low: 3 }[p];
}
function urgencyWeight(u: PendingItem["urgency"]): number {
  return { overdue: 0, today: 1, soon: 2, normal: 3 }[u];
}

function daysUntil(dateKey: string, today: string): number {
  const a = new Date(`${today}T12:00:00Z`).getTime();
  const b = new Date(`${dateKey}T12:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

function urgencyForDate(dateKey: string | null, today: string, soonDays = 3): PendingItem["urgency"] {
  if (!dateKey) return "normal";
  const d = daysUntil(dateKey, today);
  if (d < 0) return "overdue";
  if (d === 0) return "today";
  if (d <= soonDays) return "soon";
  return "normal";
}

function taskPriorityToPending(priority: string): PendingItem["priority"] {
  if (priority === "CRITICA" || priority === "CRITICAL") return "critical";
  if (priority === "ALTA" || priority === "HIGH") return "high";
  if (priority === "MEDIA" || priority === "MEDIUM") return "medium";
  return "low";
}

export function getPeriodRange(period: string, today: string): { from: Date; to: Date; fromKey: string; toKey: string; label: string } {
  const to = new Date(`${today}T23:59:59.999`);
  const days = period === "30d" ? 30 : period === "90d" ? 90 : 7;
  const fromKey = addDaysKey(today, -(days - 1));
  const from = new Date(`${fromKey}T00:00:00.000`);
  const label = period === "30d" ? "Últimos 30 dias" : period === "90d" ? "Últimos 90 dias" : "Últimos 7 dias";
  return { from, to, fromKey, toKey: today, label };
}

export async function getGeneralDashboard(options: { period?: string; activitySpace?: string; activityLimit?: number } = {}) {
  const today = toDateKey(new Date());
  const timeZone = "America/Sao_Paulo";
  const { from: dayFrom, to: dayTo } = zonedDayRange(today, timeZone);
  const period = ["7d", "30d", "90d"].includes(options.period ?? "") ? options.period! : "7d";
  const periodRange = getPeriodRange(period, today);
  const activitySpace = options.activitySpace === "work" ? "work" : "all";
  const activityLimit = Math.min(30, Math.max(5, options.activityLimit ?? 12));

  type WorkTaskRow = { id: string; title: string; dueDate: Date | null; priority: string; status: string; projectId: string | null };

  const [work, todayEvents, recentActivities, workPendingRowsRaw, reportSummary] = await Promise.all([
    getDashboardSnapshot().catch(() => null),
    listCalendarEvents({ from: dayFrom, to: dayTo }).catch(() => []),
    getRecentActivities(40, { from: periodRange.from, to: periodRange.to }).catch(() => [] as RecentActivity[]),
    db.select({ id: tasks.id, title: tasks.title, dueDate: tasks.dueDate, priority: tasks.priority, status: tasks.status, projectId: tasks.projectId })
      .from(tasks)
      .where(and(ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA"), isNotNull(tasks.dueDate), lt(tasks.dueDate, new Date(`${addDaysKey(today, 8)}T00:00:00.000`))))
      .orderBy(asc(tasks.dueDate)).limit(20).catch((): WorkTaskRow[] => []),
    getActivityReportSummary().catch((): ActivityReportSummary => ({ total: 0, createdThisMonth: 0, lastActivityRegisteredAt: null })),
  ]);
  const workPendingRows = workPendingRowsRaw as WorkTaskRow[];
  const workEvents = todayEvents;

  const pending: PendingItem[] = [];
  for (const t of workPendingRows) {
    const rawDue = t.dueDate as unknown;
    const due = rawDue instanceof Date ? rawDue.toISOString().slice(0, 10) : typeof rawDue === "string" ? rawDue.slice(0, 10) : null;
    if (!due) continue;
    const urg = urgencyForDate(due, today);
    if (urg === "normal") continue;
    pending.push({ id: `work-task-${t.id}`, title: t.title, space: "work", spaceLabel: spaceLabels.work, kind: urg === "overdue" ? "Tarefa profissional atrasada" : "Tarefa profissional próxima", priority: taskPriorityToPending(t.priority), urgency: urg, date: due, href: `/tasks/${t.id}` });
  }
  try {
    const overdueDemands = await db.select({ id: demands.id, title: demands.title, dueDate: demands.dueDate, priority: demands.priority, type: demands.type })
      .from(demands)
      .where(and(ne(demands.status, "CONCLUIDA"), ne(demands.status, "CANCELADA"), isNotNull(demands.dueDate), lt(demands.dueDate, new Date(`${today}T00:00:00.000`))))
      .orderBy(asc(demands.dueDate)).limit(10);
    for (const d of overdueDemands) {
      const due = d.dueDate ? (d.dueDate as Date).toISOString().slice(0, 10) : null;
      pending.push({ id: `work-demand-${d.id}`, title: d.title, space: "work", spaceLabel: spaceLabels.work, kind: d.type === "BUG" ? "Bug atrasado" : "Demanda atrasada", priority: taskPriorityToPending(d.priority), urgency: "overdue", date: due, href: demandHref(d) });
    }
  } catch { /* ignore */ }

  for (const e of todayEvents.slice(0, 6)) {
    pending.push({ id: `event-${e.instanceId}`, title: e.title, space: "work", spaceLabel: spaceLabels.work, kind: "Compromisso próximo", priority: "medium", urgency: "today", date: today, href: `/calendar?event=${e.eventId}` });
  }

  const deduped = Array.from(new Map(pending.map((p) => [p.id, p])).values());
  deduped.sort((a, b) => urgencyWeight(a.urgency) - urgencyWeight(b.urgency) || priorityWeight(a.priority) - priorityWeight(b.priority) || (a.date ?? "9999").localeCompare(b.date ?? "9999"));

  const mappedActivities: ActivityItem[] = recentActivities.map((a) => {
    const space = spaceFromEntityType();
    return { ...a, space, spaceLabel: spaceLabels[space], dateIso: a.date instanceof Date ? a.date.toISOString() : new Date(a.date).toISOString() };
  });
  const filteredActivities = (activitySpace !== "all" ? mappedActivities.filter((a) => a.space === activitySpace) : mappedActivities).slice(0, activityLimit);

  const upcoming = [...todayEvents].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()).slice(0, 10);

  const workSummary = {
    activeProjects: work?.kpis.work.activeProjects ?? 0,
    pendingTasks: work?.kpis.productivity.pending ?? 0,
    openDemands: work?.kpis.work.openDemands ?? 0,
    openBugs: work?.kpis.quality.openBugs ?? 0,
    inProgress: work?.kpis.work.inProgressDemands ?? 0,
    recent: (work?.recent ?? []).slice(0, 5),
  };

  const alerts = deduped.filter((p) => p.urgency === "overdue" || p.urgency === "today" || (p.urgency === "soon" && p.priority !== "low")).slice(0, 8);

  return {
    today,
    period,
    periodRange,
    activitySpace,
    work,
    workSummary,
    reportSummary,
    upcoming,
    workEventsCount: workEvents.length,
    pending: deduped.slice(0, 12),
    alerts,
    activities: filteredActivities,
    activityTotal: (activitySpace !== "all" ? mappedActivities.filter((a) => a.space === activitySpace).length : mappedActivities.length),
  };
}

export type GeneralDashboardData = Awaited<ReturnType<typeof getGeneralDashboard>>;
