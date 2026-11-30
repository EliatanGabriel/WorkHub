import Link from "next/link";
import { ReportFilters } from "@/components/reports/report-filters";
import { CountBarChart, CountLineChart, DistributionPie } from "@/components/reports/report-charts-lazy";
import { ReportTable } from "@/components/reports/report-table";
import { parseReportFilters } from "@/modules/reports/filters";
import { getProjectsReport } from "@/modules/reports/service";
import { listProjects } from "@/modules/projects/service";

export default async function ProjectsReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; const filters = parseReportFilters(sp);
  const [report, projects] = await Promise.all([getProjectsReport(filters), listProjects()]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([,v])=>v) as [string,string][]).toString();
  return <div className="space-y-4">
    <div className="flex justify-end"><Link href={`/api/reports/export?report=projects${qs?`&${qs}`:""}`} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Exportar CSV</Link></div>
    <ReportFilters projects={projects.map(p=>({id:p.id,name:p.name}))} />
    <div className="grid gap-4 xl:grid-cols-2">
      <CountBarChart title="Projetos por status" data={report.byStatus} />
      <DistributionPie title="Prioridade das demandas relacionadas" data={report.byPriority} />
      <CountBarChart title="Demandas por projeto" data={report.byProject} nameKey="name" />
      <CountLineChart title="Evolução das demandas" data={report.evolution} />
    </div>
    <ReportTable title="Projetos" columns={["Projeto","Status","Demandas","Abertas","Bugs"]} rows={report.table.map(r=>[r.name,r.status,r.demands,r.open,r.bugs])} />
  </div>;
}
