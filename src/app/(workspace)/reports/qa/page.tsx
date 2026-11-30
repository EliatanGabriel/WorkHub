import Link from "next/link";
import { ReportFilters } from "@/components/reports/report-filters";
import { CountBarChart, CountLineChart, DistributionPie } from "@/components/reports/report-charts-lazy";
import { ReportTable } from "@/components/reports/report-table";
import { parseReportFilters } from "@/modules/reports/filters";
import { getQaReport } from "@/modules/reports/service";
import { listProjects } from "@/modules/projects/service";
import { formatDateTime } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function QaReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; const filters = parseReportFilters(sp);
  const [report, projects] = await Promise.all([getQaReport(filters), listProjects()]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([,v])=>v) as [string,string][]).toString();
  return <div className="space-y-4">
    <div className="flex justify-end"><Link href={`/api/reports/export?report=qa${qs?`&${qs}`:""}`} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Exportar CSV</Link></div>
    <ReportFilters projects={projects.map(p=>({id:p.id,name:p.name}))} />
    <div className="grid gap-4 md:grid-cols-4">
      <Metric title="Taxa de aprovação" value={`${report.approvalRate}%`} note="Aprovados / execuções totais" />
      <Metric title="Execuções" value={report.totalExecutions} note={`${report.totalCases} casos`} />
      <Metric title="Reprovados" value={report.REPROVADO} note="Execuções" />
      <Metric title="Bugs de teste" value={report.bugsFromTests} note="Execuções com demanda" />
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <CountBarChart title="Execuções por resultado" data={report.byResult} />
      <DistributionPie title="Último resultado por caso" data={report.lastResults} />
      <CountLineChart title="Execuções por período" data={report.byDay} />
      <CountBarChart title="Casos mais reprovados" data={report.mostFailed} />
    </div>
    <ReportTable title="Histórico por projeto/execução" columns={["Caso","Projeto","Resultado","Executado em","Bug"]} rows={report.table.map(r=>[r.caseCode,r.project,r.result,formatDateTime(r.executedAt),r.bug?"Sim":"Não"])} />
  </div>;
}
function Metric({ title, value, note }: { title: string; value: string | number; note: string }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">{title}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{value}</div><p className="text-xs text-muted-foreground">{note}</p></CardContent></Card>;
}
