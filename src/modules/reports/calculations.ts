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
  return keys.map((key) => ({ key, count: m.get(key) ?? 0 }));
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
