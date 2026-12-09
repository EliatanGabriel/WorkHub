import { and, asc, eq, gte, isNotNull, lt, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, financePayables, growthGoals, personalHabits, personalTasks, tasks } from "@/lib/db/schema";
import { getDashboardSnapshot } from "./service";
import { getPersonalDay, todayKey, addDaysKey, habitScheduledOn } from "@/modules/personal/service";
import { getGrowthDashboard } from "@/modules/growth/service";
import { getFinanceDashboard } from "@/modules/finance/service";
import { listCalendarEvents } from "@/modules/calendar/service";
import { getRecentActivities, type RecentActivity } from "@/modules/reports/service";
import { getActivityReportSummary, type ActivityReportSummary } from "@/modules/reports/activity-service";
import { zonedDayRange } from "@/lib/calendar-time";

export type SpaceKey = "work" | "personal" | "finance";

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
  personal: "Organização pessoal",
  finance: "Finanças",
};

function spaceFromEntityType(entityType: string): SpaceKey {
  if (["project", "milestone", "demand", "task", "task_dependency", "qa_execution", "qa_run", "bug", "release", "template", "task_recurrence", "task_occurrences", "workflow_stage", "time_entry", "timer", "inbox_item", "project_idea"].includes(entityType)) return "work";
  if (["personal_task", "personal_habit", "personal_routine", "personal_note", "personal_category"].includes(entityType)) return "personal";
  if (entityType.startsWith("growth_") || entityType === "goal" || entityType === "study" || entityType === "skill" || entityType === "reading" || entityType === "journal") return "personal";
  if (entityType.startsWith("finance_") || ["transaction", "account", "payable", "receivable", "budget", "card"].includes(entityType)) return "finance";
  // fallback: treat unknown as work (legacy logs are mostly work)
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
  const today = todayKey();
  const timeZone = "America/Sao_Paulo";
  const { from: dayFrom, to: dayTo } = zonedDayRange(today, timeZone);
  const period = ["7d", "30d", "90d"].includes(options.period ?? "") ? options.period! : "7d";
  const periodRange = getPeriodRange(period, today);
  const activitySpace = options.activitySpace === "growth" ? "personal" : (options.activitySpace ?? "all");
  const activityLimit = Math.min(30, Math.max(5, options.activityLimit ?? 12));

  type WorkTaskRow = { id: string; title: string; dueDate: Date | null; priority: string; status: string; projectId: string | null };
  type PersonalTaskRow = { id: string; title: string; dueDate: string | null; priority: string };
  type GrowthGoalRow = { id: string; title: string; dueDate: string | null; status: string; measurable: boolean; currentValue: number; targetValue: number };
  type PayableRow = { id: string; title: string; dueDate: string; amountMinor: number; status: string };

  const [work, personal, growth, finance, todayEvents, recentActivities, workPendingRowsRaw, personalOverdueRowsRaw, growthGoalRowsRaw, payableRowsRaw, reportSummary] = await Promise.all([
    getDashboardSnapshot().catch(() => null),
    getPersonalDay(today).catch(() => null),
    getGrowthDashboard().catch(() => null),
    getFinanceDashboard("THIS_MONTH").catch(() => null),
    listCalendarEvents({ from: dayFrom, to: dayTo }).catch(() => []),
    getRecentActivities(40, { from: periodRange.from, to: periodRange.to }).catch(() => [] as RecentActivity[]),
    // targeted pending queries (limited)
    db.select({ id: tasks.id, title: tasks.title, dueDate: tasks.dueDate, priority: tasks.priority, status: tasks.status, projectId: tasks.projectId })
      .from(tasks)
      .where(and(ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA"), isNotNull(tasks.dueDate), lt(tasks.dueDate, new Date(`${addDaysKey(today, 8)}T00:00:00.000`))))
      .orderBy(asc(tasks.dueDate)).limit(20).catch((): WorkTaskRow[] => []),
    db.select({ id: personalTasks.id, title: personalTasks.title, dueDate: personalTasks.dueDate, priority: personalTasks.priority })
      .from(personalTasks)
      .where(and(ne(personalTasks.status, "DONE"), ne(personalTasks.status, "CANCELED"), isNotNull(personalTasks.dueDate), lt(personalTasks.dueDate, addDaysKey(today, 8))))
      .orderBy(asc(personalTasks.dueDate)).limit(20).catch((): PersonalTaskRow[] => []),
    db.select({ id: growthGoals.id, title: growthGoals.title, dueDate: growthGoals.dueDate, status: growthGoals.status, measurable: growthGoals.measurable, currentValue: growthGoals.currentValue, targetValue: growthGoals.targetValue })
      .from(growthGoals)
      .where(and(eq(growthGoals.status, "ACTIVE"), isNotNull(growthGoals.dueDate)))
      .orderBy(asc(growthGoals.dueDate)).limit(20).catch((): GrowthGoalRow[] => []),
    db.select({ id: financePayables.id, title: financePayables.title, dueDate: financePayables.dueDate, amountMinor: financePayables.amountMinor, status: financePayables.status })
      .from(financePayables)
      .where(and(eq(financePayables.status, "PENDING"), lt(financePayables.dueDate, addDaysKey(today, 8))))
      .orderBy(asc(financePayables.dueDate)).limit(20).catch((): PayableRow[] => []),
    getActivityReportSummary().catch((): ActivityReportSummary => ({ total: 0, createdThisMonth: 0, lastActivityRegisteredAt: null })),
  ]);
  const workPendingRows = workPendingRowsRaw as WorkTaskRow[];
  const personalOverdueRows = personalOverdueRowsRaw as PersonalTaskRow[];
  const growthGoalRows = growthGoalRowsRaw as GrowthGoalRow[];
  const payableRows = payableRowsRaw as PayableRow[];

  const personalEvents = todayEvents.filter((e) => e.calendarId === "calendar-personal-life");
  const workEvents = todayEvents.filter((e) => e.calendarId !== "calendar-personal-life");

  const pending: PendingItem[] = [];
  for (const t of workPendingRows) {
    const rawDue = t.dueDate as unknown;
    const due = rawDue instanceof Date ? rawDue.toISOString().slice(0, 10) : typeof rawDue === "string" ? rawDue.slice(0, 10) : null;
    if (!due) continue;
    const urg = urgencyForDate(due, today);
    if (urg === "normal") continue;
    pending.push({ id: `work-task-${t.id}`, title: t.title, space: "work", spaceLabel: spaceLabels.work, kind: urg === "overdue" ? "Tarefa profissional atrasada" : "Tarefa profissional próxima", priority: taskPriorityToPending(t.priority), urgency: urg, date: due, href: `/tasks/${t.id}` });
  }
  // overdue demands/bugs (open, dueDate past)
  try {
    const overdueDemands = await db.select({ id: demands.id, title: demands.title, dueDate: demands.dueDate, priority: demands.priority, type: demands.type })
      .from(demands)
      .where(and(ne(demands.status, "CONCLUIDA"), ne(demands.status, "CANCELADA"), isNotNull(demands.dueDate), lt(demands.dueDate, new Date(`${today}T00:00:00.000`))))
      .orderBy(asc(demands.dueDate)).limit(10);
    for (const d of overdueDemands) {
      const due = d.dueDate ? (d.dueDate as Date).toISOString().slice(0, 10) : null;
      pending.push({ id: `work-demand-${d.id}`, title: d.title, space: "work", spaceLabel: spaceLabels.work, kind: d.type === "BUG" ? "Bug atrasado" : "Demanda atrasada", priority: taskPriorityToPending(d.priority), urgency: "overdue", date: due, href: `/demands/${d.id}` });
    }
  } catch { /* ignore */ }

  for (const t of personalOverdueRows) {
    const due = t.dueDate;
    if (!due) continue;
    const urg = urgencyForDate(due, today);
    if (urg === "normal") continue;
    pending.push({ id: `personal-task-${t.id}`, title: t.title, space: "personal", spaceLabel: spaceLabels.personal, kind: urg === "overdue" ? "Tarefa pessoal atrasada" : "Tarefa pessoal próxima", priority: taskPriorityToPending(t.priority), urgency: urg, date: due, href: "/personal/tasks" });
  }
  // habits pending today (scheduled but not done)
  for (const h of (personal?.habits ?? [])) {
    if (h.scheduledToday && !h.doneToday) {
      pending.push({ id: `personal-habit-${h.id}`, title: h.name, space: "personal", spaceLabel: spaceLabels.personal, kind: "Hábito não realizado hoje", priority: "medium", urgency: "today", date: today, href: "/personal/habits" });
    }
  }
  // upcoming personal events (next 2 days) as pendências/avisos
  for (const e of todayEvents.slice(0, 6)) {
    const isPersonal = e.calendarId === "calendar-personal-life";
    pending.push({ id: `event-${e.instanceId}`, title: e.title, space: isPersonal ? "personal" : "work", spaceLabel: isPersonal ? spaceLabels.personal : spaceLabels.work, kind: "Compromisso próximo", priority: "medium", urgency: "today", date: today, href: isPersonal ? `/personal/calendar?event=${e.eventId}` : `/calendar?event=${e.eventId}` });
  }

  for (const g of growthGoalRows) {
    const due = g.dueDate;
    if (!due) continue;
    const d = daysUntil(due, today);
    const progress = g.measurable ? Math.min(100, Math.round(((g.currentValue ?? 0) / Math.max(1, g.targetValue ?? 100)) * 100)) : 0;
    if (d < 0) {
      pending.push({ id: `growth-goal-${g.id}`, title: g.title, space: "personal", spaceLabel: spaceLabels.personal, kind: "Meta atrasada", priority: "high", urgency: "overdue", date: due, href: "/growth/goals", detail: `${progress}%` });
    } else if (d <= 7) {
      pending.push({ id: `growth-goal-${g.id}`, title: g.title, space: "personal", spaceLabel: spaceLabels.personal, kind: "Meta próxima do prazo", priority: d <= 2 ? "high" : "medium", urgency: d === 0 ? "today" : "soon", date: due, href: "/growth/goals", detail: `${progress}%` });
    }
  }

  for (const p of payableRows) {
    const due = p.dueDate;
    const d = daysUntil(due, today);
    if (d < 0) pending.push({ id: `finance-payable-${p.id}`, title: p.title, space: "finance", spaceLabel: spaceLabels.finance, kind: "Conta vencida", priority: "critical", urgency: "overdue", date: due, href: "/finance/payables" });
    else if (d <= 7) pending.push({ id: `finance-payable-${p.id}`, title: p.title, space: "finance", spaceLabel: spaceLabels.finance, kind: "Conta próxima do vencimento", priority: d <= 2 ? "high" : "medium", urgency: d === 0 ? "today" : "soon", date: due, href: "/finance/payables" });
  }

  const deduped = Array.from(new Map(pending.map((p) => [p.id, p])).values());
  deduped.sort((a, b) => urgencyWeight(a.urgency) - urgencyWeight(b.urgency) || priorityWeight(a.priority) - priorityWeight(b.priority) || (a.date ?? "9999").localeCompare(b.date ?? "9999"));

  const mappedActivities: ActivityItem[] = recentActivities.map((a) => {
    const space = spaceFromEntityType(a.entityType);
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
  const personalSummary = {
    todayTasks: personal?.tasks.length ?? 0,
    pendingTasks: personal?.pending.length ?? 0,
    overdueTasks: personal?.overdue.length ?? 0,
    upcomingEvents: personalEvents.length,
    habitsPending: (personal?.habits ?? []).filter((h) => h.scheduledToday && !h.doneToday).length,
    habitsDone: (personal?.habits ?? []).filter((h) => h.doneToday).length,
    dailyProgress: personal?.progress ?? 0,
  };
  const growthSummary = {
    activeGoals: (growth?.goals ?? []).filter((g) => g.status === "ACTIVE").length,
    averageGoalProgress: (() => { const active = (growth?.goals ?? []).filter((g) => g.status === "ACTIVE"); return active.length ? Math.round(active.reduce((s, g) => s + g.progress, 0) / active.length) : 0; })(),
    scheduledStudies: (growth?.subjects ?? []).reduce((sum, s) => sum + s.plans.filter((p) => !p.done && p.scheduledDate >= today).length, 0),
    studyMinutes: (growth?.subjects ?? []).reduce((sum, s) => sum + s.minutes, 0),
    activeProjects: (growth?.projects ?? []).filter((p) => p.status === "ACTIVE").length,
    nextDeadlines: (growth?.goals ?? []).filter((g) => g.status === "ACTIVE" && g.dueDate && g.dueDate >= today).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "")).slice(0, 3),
  };
  const financeSummary = {
    totalBalanceMinor: finance?.totalBalanceMinor ?? 0,
    incomeMinor: finance?.incomeMinor ?? 0,
    expensesMinor: finance?.expensesMinor ?? 0,
    resultMinor: finance?.resultMinor ?? 0,
    payablesCount: finance?.pendingPayables.length ?? 0,
    nextDue: finance?.pendingPayables.slice(0, 3) ?? [],
    balanceTimeline: finance?.balanceTimeline ?? [],
  };

  const alerts = deduped.filter((p) => p.urgency === "overdue" || p.urgency === "today" || (p.urgency === "soon" && p.priority !== "low")).slice(0, 8);

  return {
    today,
    period,
    periodRange,
    activitySpace,
    work,
    personal,
    growth,
    finance,
    workSummary,
    personalSummary,
    growthSummary,
    financeSummary,
    reportSummary,
    upcoming,
    personalEventsCount: personalEvents.length,
    workEventsCount: workEvents.length,
    pending: deduped.slice(0, 12),
    alerts,
    activities: filteredActivities,
    activityTotal: (activitySpace !== "all" ? mappedActivities.filter((a) => a.space === activitySpace).length : mappedActivities.length),
  };
}

export type GeneralDashboardData = Awaited<ReturnType<typeof getGeneralDashboard>>;
