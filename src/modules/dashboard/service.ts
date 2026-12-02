import { eq, gte, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarEvents, categories, demands, goals, knowledgeNotes, projects, qaExecutions, tasks } from "@/lib/db/schema";
import { toDateKey } from "@/lib/dates";
import { getRecentActivities, type RecentActivity } from "@/modules/reports/service";
import { getSettings } from "@/modules/settings/service";

const priorityRank: Record<string, number> = { CRITICA: 0, ALTA: 1, MEDIA: 2, BAIXA: 3 };
const TREND_DAYS = 14;
const CLOSED_STATUSES = ["CONCLUIDA", "CANCELADA"];

function startOfDay(date: Date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, amount: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + amount);
  return d;
}

function dayLabel(dateKey: string) {
  return `${dateKey.slice(8, 10)}/${dateKey.slice(5, 7)}`;
}

export async function getDashboardSnapshot() {
  const now = new Date();
  const dayStart = startOfDay(now);
  const dayEnd = addDays(dayStart, 1);
  const trendStart = addDays(dayStart, -(TREND_DAYS - 1));

  // Try each query independently; if one fails, use empty defaults so the rest of the dashboard still renders
  /* eslint-disable @typescript-eslint/no-explicit-any */
  let projectRows: any[] = [];
  let demandRows: any[] = [];
  let taskRows: any[] = [];
  let eventRows: any[] = [];
  let qaRows: any[] = [];
  let goalRows: any[] = [];
  let noteCountRows: any[] = [];
  let recent: any[] = [];
  let settings: any = {};
  /* eslint-enable @typescript-eslint/no-explicit-any */

  try { projectRows = await db.select().from(projects); } catch (e) { console.warn("Dashboard: failed to fetch projects", e); }
  try { demandRows = await db.select({ demand: demands, project: projects }).from(demands).leftJoin(projects, eq(demands.projectId, projects.id)); } catch (e) { console.warn("Dashboard: failed to fetch demands", e); }
  try { taskRows = await db.select({ task: tasks, category: categories, project: projects }).from(tasks).leftJoin(categories, eq(tasks.categoryId, categories.id)).leftJoin(projects, eq(tasks.projectId, projects.id)); } catch (e) { console.warn("Dashboard: failed to fetch tasks", e); }
  try { eventRows = await db.select({ event: calendarEvents, project: projects }).from(calendarEvents).leftJoin(projects, eq(calendarEvents.projectId, projects.id)).where(gte(calendarEvents.startAt, dayStart)).orderBy(calendarEvents.startAt).limit(12); } catch (e) { console.warn("Dashboard: failed to fetch events", e); }
  try { qaRows = await db.select({ result: qaExecutions.result, count: sql<number>`count(*)` }).from(qaExecutions).groupBy(qaExecutions.result); } catch (e) { console.warn("Dashboard: failed to fetch QA data", e); }
  try { goalRows = await db.select({ id: goals.id, status: goals.status }).from(goals); } catch (e) { console.warn("Dashboard: failed to fetch goals", e); }
  try { noteCountRows = await db.select({ value: sql<number>`count(*)` }).from(knowledgeNotes); } catch (e) { console.warn("Dashboard: failed to fetch knowledge notes", e); }
  try { recent = await getRecentActivities(12); } catch (e) { console.warn("Dashboard: failed to fetch recent activities", e); }
  try { settings = await getSettings(); } catch (e) { console.warn("Dashboard: failed to fetch settings", e); }

  const isOpen = (status: string) => !CLOSED_STATUSES.includes(status);

  const openTasks = taskRows.filter(({ task }) => isOpen(task.status));
  const pendingTasks = taskRows.filter(({ task }) => ["A_FAZER", "EM_ANDAMENTO"].includes(task.status));
  const completedTasks = taskRows.filter(({ task }) => task.status === "CONCLUIDA");
  const inProgressTasks = taskRows.filter(({ task }) => task.status === "EM_ANDAMENTO");
  const overdueTasks = openTasks.filter(({ task }) => task.dueDate && task.dueDate < dayStart);
  const completedToday = completedTasks.filter(({ task }) => {
    const doneAt = task.completedAt ?? task.updatedAt;
    return doneAt >= dayStart && doneAt < dayEnd;
  });
  const todayTasks = taskRows
    .filter(({ task }) => {
      if (!isOpen(task.status)) return false;
      const dueToday = task.dueDate && task.dueDate >= dayStart && task.dueDate < dayEnd;
      return Boolean(dueToday) || task.status === "EM_ANDAMENTO";
    })
    .sort((a, b) => {
      const ta = a.task.dueTime ?? "99:99";
      const tb = b.task.dueTime ?? "99:99";
      if (ta !== tb) return ta.localeCompare(tb);
      return (priorityRank[a.task.priority] ?? 9) - (priorityRank[b.task.priority] ?? 9);
    });

  const openDemands = demandRows.filter(({ demand }) => isOpen(demand.status));
  const inProgressDemandRows = demandRows.filter(({ demand }) => demand.status === "EM_ANDAMENTO");
  const demandsDueToday = openDemands.filter(({ demand }) => demand.dueDate && demand.dueDate >= dayStart && demand.dueDate < dayEnd);
  const bugRows = demandRows.filter(({ demand }) => demand.type === "BUG");
  const openBugs = bugRows.filter(({ demand }) => isOpen(demand.status));

  const todayEvents = eventRows.filter(({ event }) => event.startAt >= dayStart && event.startAt < dayEnd);
  const upcomingEvents = eventRows.filter(({ event }) => event.startAt >= now).slice(0, 5);

  const qaCount = (result: string) => Number(qaRows.find((row) => row.result === result)?.count ?? 0);
  const approved = qaCount("APROVADO");
  const reproved = qaCount("REPROVADO");
  const blocked = qaCount("BLOQUEADO");
  const qaExecutionsTotal = qaRows.reduce((sum, row) => sum + Number(row.count), 0);
  const considered = approved + reproved + blocked;
  const approvalRate = considered ? Math.round((approved / considered) * 100) : 0;

  const activeProjects = projectRows.filter((p) => p.status === "active").length;
  const completedProjects = projectRows.filter((p) => p.status === "completed").length;
  const activeGoals = goalRows.filter((g) => g.status === "ACTIVE").length;

  const trendMap = new Map<string, { date: string; label: string; created: number; completed: number }>();
  for (let i = 0; i < TREND_DAYS; i++) {
    const key = toDateKey(addDays(trendStart, i));
    trendMap.set(key, { date: key, label: dayLabel(key), created: 0, completed: 0 });
  }
  for (const { task } of taskRows) {
    if (task.createdAt >= trendStart) {
      const bucket = trendMap.get(toDateKey(task.createdAt));
      if (bucket) bucket.created += 1;
    }
    const doneAt = task.completedAt ?? (task.status === "CONCLUIDA" ? task.updatedAt : null);
    if (doneAt && doneAt >= trendStart) {
      const bucket = trendMap.get(toDateKey(doneAt));
      if (bucket) bucket.completed += 1;
    }
  }
  const flow = [...trendMap.values()];

  const openItems = [
    { key: "projects", label: "Projetos", count: activeProjects, href: "/projects" },
    { key: "demands", label: "Demandas", count: openDemands.length, href: "/demands" },
    { key: "tasks", label: "Tarefas", count: pendingTasks.length, href: "/tasks" },
    { key: "bugs", label: "Bugs", count: openBugs.length, href: "/bugs" },
    { key: "goals", label: "Metas", count: activeGoals, href: "/goals" },
  ];

  const deadlines = [
    ...openTasks
      .filter(({ task }) => task.dueDate && task.dueDate >= dayStart)
      .map(({ task, project }) => ({
        id: task.id,
        kind: "task" as const,
        title: task.title,
        dueDate: task.dueDate as Date,
        dueTime: task.dueTime,
        priority: task.priority,
        context: project?.name ?? null,
        href: `/tasks/${task.id}`,
      })),
    ...openDemands
      .filter(({ demand }) => demand.dueDate && demand.dueDate >= dayStart)
      .map(({ demand, project }) => ({
        id: demand.id,
        kind: "demand" as const,
        title: demand.title,
        dueDate: demand.dueDate as Date,
        dueTime: null,
        priority: demand.priority,
        context: project?.name ?? null,
        href: `/demands/${demand.id}`,
      })),
  ]
    .sort((a, b) => {
      const byDate = a.dueDate.getTime() - b.dueDate.getTime();
      if (byDate !== 0) return byDate;
      return (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9);
    })
    .slice(0, 6);

  const visibleRecent = (recent as RecentActivity[])
    .filter((item: RecentActivity) => !["settings", "system"].includes(item.entityType))
    .slice(0, 8);

  return {
    generatedAt: now,
    profileName: (settings as { profile?: { name?: string } } | undefined)?.profile?.name ?? "WorkHub",
    today: {
      date: dayStart,
      counts: {
        tasks: todayTasks.length,
        demands: demandsDueToday.length,
        events: todayEvents.length,
        overdue: overdueTasks.length,
        inProgress: inProgressTasks.length,
        completed: completedToday.length,
      },
      overduePreview: overdueTasks
        .sort((a, b) => (a.task.dueDate?.getTime() ?? 0) - (b.task.dueDate?.getTime() ?? 0))
        .slice(0, 3)
        .map(({ task }) => task.title),
    },
    kpis: {
      productivity: {
        pending: pendingTasks.length,
        completed: completedTasks.length,
        overdue: overdueTasks.length,
      },
      work: {
        activeProjects,
        totalProjects: projectRows.length,
        completedProjects,
        openDemands: openDemands.length,
        inProgressDemands: inProgressDemandRows.length,
      },
      quality: {
        bugs: bugRows.length,
        openBugs: openBugs.length,
        qaExecutions: qaExecutionsTotal,
        approvalRate,
        approved,
        reproved,
        blocked,
      },
    },
    charts: {
      flow,
      openItems,
      hasFlowData: flow.some((item) => item.created > 0 || item.completed > 0),
      hasOpenItems: openItems.some((item) => item.count > 0),
    },
    upcoming: {
      events: upcomingEvents.map(({ event, project }) => ({
        id: event.id,
        title: event.title,
        startAt: event.startAt,
        endAt: event.endAt,
        type: event.type,
        project: project?.name ?? null,
      })),
      deadlines,
    },
    recent: visibleRecent,
    totals: {
      knowledgeNotes: Number(noteCountRows[0]?.value ?? 0),
    },
  };
}

export type DashboardSnapshot = Awaited<ReturnType<typeof getDashboardSnapshot>>;
