import { parseDateInput } from "@/lib/dates";

export type ReportFilters = {
  from?: Date;
  to?: Date;
  projectId?: string;
  status?: string;
  priority?: string;
  type?: string;
};

export function parseReportFilters(sp: Record<string, string | undefined>): ReportFilters {
  const from = parseDateInput(sp.from) ?? undefined;
  const toDate = parseDateInput(sp.to);
  if (toDate) toDate.setHours(23, 59, 59, 999);
  return {
    from,
    to: toDate ?? undefined,
    projectId: sp.projectId || undefined,
    status: sp.status || undefined,
    priority: sp.priority || undefined,
    type: sp.type || undefined,
  };
}

export function hasReportFilters(f: ReportFilters) {
  return !!(f.from || f.to || f.projectId || f.status || f.priority || f.type);
}
