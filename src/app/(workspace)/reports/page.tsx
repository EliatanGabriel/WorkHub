import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReportFilters } from "@/components/reports/report-filters";
import { CountBarChart, DistributionPie } from "@/components/reports/report-charts";
import { ReportTable } from "@/components/reports/report-table";
import { parseReportFilters } from "@/modules/reports/filters";
import { getDashboardData, getProjectsReport, getDemandsReport } from "@/modules/reports/service";
import { listProjects } from "@/modules/projects/service";
import { formatDateTime } from "@/lib/dates";
import Link from "next/link";

export default async function ReportsOverviewPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filters = parseReportFilters(sp);
  const [data, projects, pReport, dReport] = await Promise.all([getDashboardData(filters), listProjects(), getProjectsReport(filters), getDemandsReport(filters)]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([,v])=>v) as [string,string][]).toString();
  const exportHref = `/api/reports/export?report=overview${qs ? `&${qs}` : ""}`;
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><Link href={exportHref} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Exportar CSV</Link></div>
      <ReportFilters projects={projects.map(p=>({id:p.id,name:p.name}))} />
      <div className="grid gap-4 md:grid-cols-4">
        <Metric title="Projetos ativos" value={data.projects.active} note={`${data.projects.total} total`} />
        <Metric title="Demandas abertas" value={data.demands.open} note={`${data.demands.total} total`} />
        <Metric title="Taxa aprovação QA" value={`${data.qa.approvalRate}%`} note={`${data.qa.totalExecutions} execuções`} />
        <Metric title="Tarefas atrasadas" value={data.organization.overdue} note={`${data.organization.pending} pendentes`} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <CountBarChart title="Projetos por status" data={pReport.byStatus} />
        <CountBarChart title="Demandas por status" data={dReport.byStatus} />
        <DistributionPie title="Demandas por prioridade" data={data.demands.byPriority} />
        <CountBarChart title="Resultados QA" data={data.qa.byResult} />
      </div>
      <ReportTable title="Atividades recentes" columns={["Data","Atividade","Link"]} rows={data.recent.map(a=>[formatDateTime(a.date), a.text, a.href ? a.href : "—"])} />
    </div>
  );
}

function Metric({ title, value, note }: { title: string; value: string | number; note: string }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">{title}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{value}</div><p className="text-xs text-muted-foreground">{note}</p></CardContent></Card>;
}
