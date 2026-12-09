import Link from "next/link";
import { ReportFilters } from "@/components/reports/report-filters";
import { ReportsAnalyticsTabs } from "@/components/reports/reports-analytics-tabs";
import { CountBarChart, CountLineChart, DistributionPie } from "@/components/reports/report-charts-lazy";
import { ReportTable } from "@/components/reports/report-table";
import { parseReportFilters } from "@/modules/reports/filters";
import { getQaReport, getReportFilterOptions } from "@/modules/reports/service";
import { formatDateTime } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function QaReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; const filters = parseReportFilters(sp);
  const [report, options] = await Promise.all([
    getQaReport(filters),
    getReportFilterOptions({ projectId: filters.projectId, planId: filters.planId }),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([,v])=>v) as [string,string][]).toString();
  return <div className="space-y-4">
    <ReportsAnalyticsTabs />
    <div className="flex justify-end"><Link href={`/api/reports/export?report=qa${qs?`&${qs}`:""}`} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Exportar CSV</Link><Link href="/api/export/pdf?type=qa" className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm hover:bg-accent">Exportar PDF</Link></div>
    <ReportFilters {...options} />
    <div className="grid gap-4 md:grid-cols-4">
      <Metric title="Taxa de aprovação" value={`${report.approvalRate}%`} note="Aprovados / execuções consideradas" />
      <Metric title="Execuções" value={report.totalExecutions} note={`${report.totalCases} casos`} />
      <Metric title="Reprovados" value={report.REPROVADO} note="Execuções" />
      <Metric title="Bugs de teste" value={report.bugsFromTests} note={`${report.linkedBugs} demandas vinculadas`} />
      <Metric title="Cobertura de casos" value={`${report.coverageRate}%`} note={`${report.coveredCases}/${report.totalCases} casos executados`} />
      <Metric title="Bugs antigos" value={report.oldBugs} note={`${report.openBugs} bugs abertos`} />
      <Metric title="Retestes" value={report.retests} note={`${report.retestRate}% das execuções`} />
      <Metric title="Sem execução" value={report.uncoveredCases} note="Casos no filtro atual" />
    </div>
    <div className="grid gap-4 xl:grid-cols-2">
      <CountBarChart title="Execuções por resultado" data={report.byResult} />
      <DistributionPie title="Último resultado por caso" data={report.lastResults} />
      <CountLineChart title="Execuções por período" data={report.byDay} />
      <CountBarChart title="Casos mais reprovados" data={report.mostFailed} />
    </div>
    <ReportTable title="Bugs antigos" columns={["Demanda","Idade (dias)"]} rows={report.oldBugRows.map(r=>[r.title,r.ageDays])} />
    <ReportTable title="Histórico por projeto/execução" columns={["Caso","Projeto","Resultado","Executado em","Bug"]} rows={report.table.map(r=>[r.caseCode,r.project,r.result,formatDateTime(r.executedAt),r.bug?"Sim":"Não"])} />
  </div>;
}
function Metric({ title, value, note }: { title: string; value: string | number; note: string }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">{title}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{value}</div><p className="text-xs text-muted-foreground">{note}</p></CardContent></Card>;
}
