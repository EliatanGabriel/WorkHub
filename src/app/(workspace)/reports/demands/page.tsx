import Link from "next/link";
import { ReportFilters } from "@/components/reports/report-filters";
import { ReportsAnalyticsTabs } from "@/components/reports/reports-analytics-tabs";
import { CountBarChart, DistributionPie } from "@/components/reports/report-charts-lazy";
import { ReportTable } from "@/components/reports/report-table";
import { parseReportFilters } from "@/modules/reports/filters";
import { getDemandsReport, getReportFilterOptions } from "@/modules/reports/service";
import { formatDate } from "@/lib/dates";

export default async function DemandsReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; const filters = parseReportFilters(sp);
  const [report, options] = await Promise.all([
    getDemandsReport(filters),
    getReportFilterOptions({ projectId: filters.projectId, planId: filters.planId }),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([,v])=>v) as [string,string][]).toString();
  return <div className="space-y-4">
    <ReportsAnalyticsTabs />
    <div className="flex justify-end"><Link href={`/api/reports/export?report=demands${qs?`&${qs}`:""}`} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Exportar CSV</Link><Link href="/api/export/pdf?type=demands" className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm hover:bg-accent">Exportar PDF</Link></div>
    <ReportFilters {...options} />
    <div className="grid gap-4 xl:grid-cols-2">
      <CountBarChart title="Demandas por status" data={report.byStatus} />
      <DistributionPie title="Demandas por tipo" data={report.byType} />
      <CountBarChart title="Bugs por prioridade" data={report.bugsByPriority} />
      <CountBarChart title="Demandas por projeto" data={report.byProject} />
    </div>
    <ReportTable title="Demandas atrasadas" columns={["Título","Projeto","Prioridade","Vencimento","Status"]} rows={report.overdue.map(r=>[r.title,r.project,r.priority,formatDate(r.dueDate),r.status])} />
    <ReportTable title="Demandas" columns={["Título","Projeto","Tipo","Prioridade","Status","Vencimento"]} rows={report.table.map(r=>[r.title,r.project,r.type,r.priority,r.status,formatDate(r.dueDate)])} />
  </div>;
}
