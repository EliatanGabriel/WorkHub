import { toDateKey } from "@/lib/dates";
import type { ReportFilters } from "./filters";

export function inDateRange(date: Date | null | undefined, f: Pick<ReportFilters, "from" | "to">) {
  if (!date) return !f.from && !f.to;
  if (f.from && date < f.from) return false;
  if (f.to && date > f.to) return false;
  return true;
}

export function countBy<T>(rows: T[], key: (r: T) => string | null | undefined) {
  const m = new Map<string, number>();
  for (const r of rows) {
    const k = key(r);
    if (!k) continue;
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([key, count]) => ({ key, count }));
}

export function fillCounts(rows: { key: string; count: number }[], keys: string[]) {
  const m = new Map(rows.map((r) => [r.key, r.count]));
  const filled = keys.map((key) => ({ key, count: m.get(key) ?? 0 }));
  const known = new Set(keys);
  for (const row of rows) {
    if (!known.has(row.key) && row.count > 0) filled.push({ key: row.key, count: row.count });
  }
  return filled;
}

export function groupByDay<T>(rows: T[], getDate: (r: T) => Date | null | undefined, f: Pick<ReportFilters, "from" | "to"> = {}) {
  const m = new Map<string, number>();
  for (const r of rows) {
    const d = getDate(r);
    if (!d || !inDateRange(d, f)) continue;
    const k = toDateKey(d);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count }));
}

export function qaApprovalRate(approved: number, reproved: number, blocked: number) {
  const considered = approved + reproved + blocked;
  if (!considered) return 0;
  return Math.round((approved / considered) * 100);
}

export function latestExecutionByCase<T extends { caseId: string; executedAt: Date }>(rows: T[]) {
  const m = new Map<string, T>();
  for (const r of rows) {
    const prev = m.get(r.caseId);
    if (!prev || r.executedAt > prev.executedAt) m.set(r.caseId, r);
  }
  return [...m.values()];
}

export const BUG_AGING_STALE_DAYS = 7;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type AgingBug = { createdAt: Date; completedAt?: Date | null };
export type RetestCandidate = { caseId: string; executedAt: Date; result: string };

export function caseExecutionCoverage<T extends { id: string }>(
  cases: readonly T[],
  executions: readonly { caseId: string }[],
) {
  const executedCases = new Set(executions.map((e) => e.caseId));
  const coveredCases = cases.filter((c) => executedCases.has(c.id)).length;
  const totalCases = cases.length;
  return {
    totalCases,
    coveredCases,
    uncoveredCases: totalCases - coveredCases,
    coverageRate: totalCases ? Math.round((coveredCases / totalCases) * 100) : 0,
  };
}

export function bugAgeDays(bug: AgingBug, now: Date = new Date()) {
  const end = bug.completedAt ?? now;
  return Math.max(0, Math.floor((end.getTime() - bug.createdAt.getTime()) / MS_PER_DAY));
}

export function bugAging<T extends AgingBug>(bugs: readonly T[], now: Date = new Date(), staleDays = BUG_AGING_STALE_DAYS) {
  const openBugs = bugs.filter((b) => !b.completedAt);
  const ages = openBugs.map((b) => bugAgeDays(b, now));
  const totalAge = ages.reduce((sum, age) => sum + age, 0);
  return {
    total: bugs.length,
    open: openBugs.length,
    stale: ages.filter((age) => age >= staleDays).length,
    avgAgeDays: ages.length ? Math.round(totalAge / ages.length) : 0,
    oldestAgeDays: ages.length ? Math.max(...ages) : 0,
    staleDays,
  };
}

export function retestExecutions<T extends RetestCandidate>(executions: readonly T[]): T[] {
  const byCase = new Map<string, T[]>();
  for (const execution of executions) {
    const list = byCase.get(execution.caseId) ?? [];
    list.push(execution);
    byCase.set(execution.caseId, list);
  }
  const retests: T[] = [];
  for (const list of byCase.values()) {
    const chronological = [...list].sort((a, b) => a.executedAt.getTime() - b.executedAt.getTime());
    let failedAt: Date | null = null;
    for (const execution of chronological) {
      if (failedAt && execution.executedAt.getTime() > failedAt.getTime()) {
        retests.push(execution);
        failedAt = null;
      }
      if (execution.result === "REPROVADO" || execution.result === "BLOQUEADO") failedAt = execution.executedAt;
    }
  }
  return retests;
}

export function retestRate(executions: readonly RetestCandidate[]) {
  if (!executions.length) return 0;
  return Math.round((retestExecutions(executions).length / executions.length) * 100);
}
