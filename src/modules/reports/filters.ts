import { parseDateInput } from "@/lib/dates";

export type ReportFilters = {
  from?: Date;
  to?: Date;
  projectId?: string;
  status?: string;
  priority?: string;
  type?: string;
  planId?: string;
  suiteId?: string;
  caseId?: string;
  projectVersionId?: string;
  platform?: string;
  demandId?: string;
  bugOnly?: boolean;
};

function parseBooleanInput(value: string | undefined) {
  return value === "true" || value === "1";
}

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
    planId: sp.planId || undefined,
    suiteId: sp.suiteId || undefined,
    caseId: sp.caseId || undefined,
    projectVersionId: sp.projectVersionId || undefined,
    platform: sp.platform || undefined,
    demandId: sp.demandId || undefined,
    bugOnly: parseBooleanInput(sp.bugOnly),
  };
}

export function hasReportFilters(f: ReportFilters) {
  return !!(
    f.from || f.to || f.projectId || f.status || f.priority || f.type ||
    f.planId || f.suiteId || f.caseId || f.projectVersionId || f.platform ||
    f.demandId || f.bugOnly
  );
}
