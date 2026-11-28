export type ReportFilters = {
  from?: Date;
  to?: Date;
  projectId?: string;
  status?: string;
  priority?: string;
  type?: string;
};

export function parseReportFilters(sp: Record<string, string | undefined>): ReportFilters {
  const from = sp.from ? new Date(`${sp.from}T00:00:00`) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59.999`) : undefined;
  return {
    from: from && !Number.isNaN(from.getTime()) ? from : undefined,
    to: to && !Number.isNaN(to.getTime()) ? to : undefined,
    projectId: sp.projectId || undefined,
    status: sp.status || undefined,
    priority: sp.priority || undefined,
    type: sp.type || undefined,
  };
}

export function hasReportFilters(f: ReportFilters) {
  return !!(f.from || f.to || f.projectId || f.status || f.priority || f.type);
}
