import { and, eq, gte, inArray, lt, notInArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { bugDetails, demands, projects, qaCases, qaExecutions, tasks } from "@/lib/db/schema";
import { demandHref } from "@/lib/demands";
import { isBugOpenEffective, isDemandOpen, metricsTodayKey } from "@/modules/metrics/service";
import { zonedMidnight } from "@/lib/calendar-time";
import { METRICS_TIMEZONE } from "@/modules/metrics/service";

export type PriorityLevel = "critical" | "high" | "medium" | "low";
export type PriorityKind = "task" | "demand" | "stage" | "qa_execution";

export type PriorityItem = {
  kind: PriorityKind;
  id: string;
  title: string;
  projectId: string | null;
  projectName: string | null;
  href: string;
  originalPriority: string | null;
  /** Pontuação calculada (0–100), determinística; não substitui a prioridade cadastrada. */
  score: number;
  level: PriorityLevel;
  reasons: string[];
  dueDate: Date | null;
  updatedAt: Date;
};

export const PRIORITY_WEIGHTS = {
  base: { URGENTE: 40, CRITICA: 35, ALTA: 25, MEDIA: 12, BAIXA: 5 } as Record<string, number>,
  overdue: 30,
  dueWithin3Days: 15,
  dueWithin7Days: 8,
  stale14Days: 12,
  severityCritical: 10,
  severityHigh: 5,
  qaReproved: 20,
  qaBlocked: 15,
} as const;

export type PriorityScoreInput = {
  originalPriority?: string | null;
  dueDate?: Date | null;
  updatedAt: Date;
  severity?: string | null;
  qaResult?: string | null;
  now: Date;
};

export function levelForScore(score: number): PriorityLevel {
  if (score >= 60) return "critical";
  if (score >= 35) return "high";
  if (score >= 18) return "medium";
  return "low";
}

/** Pontuação determinística de prioridade (regras explícitas, sem IA). */
export function scorePriorityItem(input: PriorityScoreInput): { score: number; level: PriorityLevel; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const priority = (input.originalPriority ?? "").toUpperCase();
  const base = PRIORITY_WEIGHTS.base[priority] ?? 0;
  if (base > 0) {
    score += base;
    reasons.push(`Prioridade cadastrada ${priority}`);
  }
  if (input.dueDate) {
    const startOfToday = new Date(input.now);
    startOfToday.setHours(0, 0, 0, 0);
    const diffDays = Math.floor((startOfToday.getTime() - new Date(input.dueDate).setHours(0, 0, 0, 0)) / 86_400_000);
    if (diffDays > 0) {
      score += PRIORITY_WEIGHTS.overdue;
      reasons.push(`Atrasada há ${diffDays} dia${diffDays === 1 ? "" : "s"}`);
    } else if (diffDays === 0) {
      score += PRIORITY_WEIGHTS.dueWithin3Days;
      reasons.push("Vence hoje");
    } else if (diffDays >= -3) {
      score += PRIORITY_WEIGHTS.dueWithin3Days;
      reasons.push(`Vence em ${-diffDays} dia${diffDays === -1 ? "" : "s"}`);
    } else if (diffDays >= -7) {
      score += PRIORITY_WEIGHTS.dueWithin7Days;
      reasons.push(`Vence em ${-diffDays} dias`);
    }
  }
  const idleDays = Math.floor((input.now.getTime() - input.updatedAt.getTime()) / 86_400_000);
  if (idleDays >= 14) {
    score += PRIORITY_WEIGHTS.stale14Days;
    reasons.push(`Sem atualização há ${idleDays} dias`);
  }
  if (input.severity === "CRITICAL") {
    score += PRIORITY_WEIGHTS.severityCritical;
    reasons.push("Severidade crítica");
  } else if (input.severity === "HIGH") {
    score += PRIORITY_WEIGHTS.severityHigh;
    reasons.push("Severidade alta");
  }
  if (input.qaResult === "REPROVADO") {
    score += PRIORITY_WEIGHTS.qaReproved;
    reasons.push("Execução de QA reprovada");
  } else if (input.qaResult === "BLOQUEADO") {
    score += PRIORITY_WEIGHTS.qaBlocked;
    reasons.push("Execução de QA bloqueada");
  }
  score = Math.max(0, Math.min(100, score));
  return { score, level: levelForScore(score), reasons };
}

export type PriorityFilters = {
  projectId?: string;
  assigneeId?: string;
  kind?: PriorityKind;
  limit?: number;
  now?: Date;
};

export async function getPriorityItems(filters: PriorityFilters = {}): Promise<PriorityItem[]> {
  const now = filters.now ?? new Date();
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const todayKey = metricsTodayKey(now);
  const dayStart = zonedMidnight(todayKey, METRICS_TIMEZONE);
  const items: PriorityItem[] = [];

  const kinds = filters.kind ? [filters.kind] : (["task", "demand", "stage", "qa_execution"] as PriorityKind[]);

  if (kinds.includes("task")) {
    const conds = [notInArray(tasks.status, ["CONCLUIDA", "CANCELADA"])];
    if (filters.projectId) conds.push(eq(tasks.projectId, filters.projectId));
    if (filters.assigneeId) conds.push(eq(tasks.assigneeId, filters.assigneeId));
    const rows = await db
      .select({ task: tasks, project: { id: projects.id, name: projects.name } })
      .from(tasks)
      .leftJoin(projects, eq(tasks.projectId, projects.id))
      .where(and(...conds));
    for (const { task, project } of rows) {
      const scored = scorePriorityItem({ originalPriority: task.priority, dueDate: task.dueDate, updatedAt: task.updatedAt, now });
      items.push({
        kind: "task",
        id: task.id,
        title: task.title,
        projectId: task.projectId,
        projectName: project?.name ?? null,
        href: `/tasks/${task.id}`,
        originalPriority: task.priority,
        score: scored.score,
        level: scored.level,
        reasons: scored.reasons,
        dueDate: task.dueDate,
        updatedAt: task.updatedAt,
      });
    }
  }

  if (kinds.includes("demand")) {
    const conds = [notInArray(demands.status, ["CONCLUIDA", "CANCELADA"])];
    if (filters.projectId) conds.push(eq(demands.projectId, filters.projectId));
    if (filters.assigneeId) conds.push(eq(demands.assigneeId, filters.assigneeId));
    const rows = await db
      .select({ demand: demands, bugStatus: bugDetails.status, project: { id: projects.id, name: projects.name } })
      .from(demands)
      .leftJoin(bugDetails, eq(bugDetails.demandId, demands.id))
      .leftJoin(projects, eq(demands.projectId, projects.id))
      .where(and(...conds));
    for (const { demand, bugStatus, project } of rows) {
      if (demand.type === "BUG" && !isBugOpenEffective(demand.status, bugStatus)) continue;
      if (!isDemandOpen(demand.status)) continue;
      const scored = scorePriorityItem({ originalPriority: demand.priority, dueDate: demand.dueDate, updatedAt: demand.updatedAt, severity: demand.severity, now });
      items.push({
        kind: "demand",
        id: demand.id,
        title: demand.title,
        projectId: demand.projectId,
        projectName: project?.name ?? null,
        href: demandHref(demand),
        originalPriority: demand.priority,
        score: scored.score,
        level: scored.level,
        reasons: scored.reasons,
        dueDate: demand.dueDate,
        updatedAt: demand.updatedAt,
      });
    }
  }

  if (kinds.includes("stage") && !filters.assigneeId) {
    const { projectStages } = await import("@/lib/db/schema/project-planning");
    const rows = await db
      .select({ stage: projectStages, project: { id: projects.id, name: projects.name } })
      .from(projectStages)
      .leftJoin(projects, eq(projectStages.projectId, projects.id))
      .where(
        and(
          inArray(projectStages.status, ["PLANEJADA", "EM_ANDAMENTO"]),
          lt(projectStages.endDate, new Date(dayStart.getTime() + 7 * 86_400_000)),
          gte(projectStages.endDate, new Date(dayStart.getTime() - 60 * 86_400_000)),
          filters.projectId ? eq(projectStages.projectId, filters.projectId) : undefined,
        ),
      );
    for (const { stage, project } of rows) {
      const scored = scorePriorityItem({ originalPriority: stage.priority, dueDate: stage.endDate, updatedAt: stage.updatedAt, now });
      items.push({
        kind: "stage",
        id: stage.id,
        title: stage.name,
        projectId: stage.projectId,
        projectName: project?.name ?? null,
        href: `/projects/planning/${stage.projectId}?tab=schedule`,
        originalPriority: stage.priority,
        score: scored.score,
        level: scored.level,
        reasons: [`Etapa do planejamento: ${stage.name}`, ...scored.reasons],
        dueDate: stage.endDate,
        updatedAt: stage.updatedAt,
      });
    }
  }

  if (kinds.includes("qa_execution") && !filters.assigneeId) {
    const since = new Date(dayStart.getTime() - 30 * 86_400_000);
    const rows = await db
      .select({ execution: qaExecutions, case: qaCases, project: { id: projects.id, name: projects.name } })
      .from(qaExecutions)
      .innerJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
      .leftJoin(projects, eq(qaCases.projectId, projects.id))
      .where(
        and(
          inArray(qaExecutions.result, ["REPROVADO", "BLOQUEADO"]),
          gte(qaExecutions.executedAt, since),
          filters.projectId ? eq(qaCases.projectId, filters.projectId) : undefined,
        ),
      )
      .orderBy(qaExecutions.executedAt);
    for (const { execution, case: qaCase, project } of rows) {
      const scored = scorePriorityItem({ originalPriority: qaCase.priority, dueDate: null, updatedAt: execution.executedAt, qaResult: execution.result, now });
      const qaScore = Math.max(scored.score, execution.result === "REPROVADO" ? 45 : 38);
      items.push({
        kind: "qa_execution",
        id: execution.id,
        title: `${qaCase.code} — ${qaCase.title}`,
        projectId: qaCase.projectId,
        projectName: project?.name ?? null,
        href: `/qa/executions/${execution.id}`,
        originalPriority: qaCase.priority,
        score: qaScore,
        level: levelForScore(qaScore),
        reasons: scored.reasons,
        dueDate: null,
        updatedAt: execution.executedAt,
      });
    }
  }

  items.sort((a, b) => b.score - a.score || (a.dueDate?.getTime() ?? Infinity) - (b.dueDate?.getTime() ?? Infinity));
  const seen = new Set<string>();
  return items
    .filter((item) => {
      const key = `${item.kind}:${item.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, limit);
}
