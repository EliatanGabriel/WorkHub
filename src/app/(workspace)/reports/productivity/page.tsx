import Link from "next/link";
import { ReportFilters } from "@/components/reports/report-filters";
import { ReportsAnalyticsTabs } from "@/components/reports/reports-analytics-tabs";
import { CountBarChart, CountLineChart, DistributionPie } from "@/components/reports/report-charts-lazy";
import { ReportTable } from "@/components/reports/report-table";
import { parseReportFilters } from "@/modules/reports/filters";
import { getProductivityReport, getReportFilterOptions } from "@/modules/reports/service";
import { formatDate } from "@/lib/dates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function ProductivityReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams; const filters = parseReportFilters(sp);
  const [report, options] = await Promise.all([
    getProductivityReport(filters),
    getReportFilterOptions({ projectId: filters.projectId, planId: filters.planId }),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([,v])=>v) as [string,string][]).toString();
  const completed = report.table.filter(r=>r.status==="CONCLUIDA").length;
  return <div className="space-y-4">
    <ReportsAnalyticsTabs />
    <div className="flex justify-end"><Link href={`/api/reports/export?report=productivity${qs?`&${qs}`:""}`} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Exportar CSV</Link><Link href="/api/export/pdf?type=productivity" className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm hover:bg-accent">Exportar PDF</Link></div>
    <ReportFilters {...options} />
    <div className="grid gap-4 md:grid-cols-3"><Metric title="Concluídas" value={completed} note="No filtro atual" /><Metric title="Atrasadas" value={report.overdue} note="Pendentes com vencimento passado" /><Metric title="Categorias" value={report.byCategory.length} note="Com tarefas" /></div>
    <div className="grid gap-4 xl:grid-cols-2">
      <CountLineChart title="Tarefas concluídas por período" data={report.completedByPeriod} />
      <CountBarChart title="Tarefas por categoria" data={report.byCategory} />
      <DistributionPie title="Distribuição por prioridade" data={report.byPriority} />
    </div>
    <Card><CardHeader className="pb-2"><CardTitle className="text-base">Distribuição por responsável</CardTitle></CardHeader><CardContent>
      {report.byAssignee.length === 0 ? <p className="text-sm text-muted-foreground">Sem tarefas no filtro atual.</p> : (
        <div className="space-y-1.5">
          {report.byAssignee.map((row) => (
            <div key={row.assignee} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="min-w-40 font-medium">{row.assignee}</span>
              <span className="text-muted-foreground">{row.completed} concluída(s) · {row.open} aberta(s) · {row.overdue} atrasada(s)</span>
            </div>
          ))}
          <p className="pt-1 text-[11px] text-muted-foreground">Contagens operacionais por responsável — não medem produtividade individual isoladamente (considere complexidade e contexto).</p>
        </div>
      )}
    </CardContent></Card>
    <ReportTable title="Tarefas" columns={["Título","Projeto","Categoria","Prioridade","Status","Vencimento"]} rows={report.table.map(r=>[r.title,r.project,r.category,r.priority,r.status,formatDate(r.dueDate)])} />
  </div>;
}
function Metric({ title, value, note }: { title: string; value: string | number; note: string }) {
  return <Card><CardHeader className="pb-2"><CardTitle className="text-sm font-medium">{title}</CardTitle></CardHeader><CardContent><div className="text-2xl font-bold">{value}</div><p className="text-xs text-muted-foreground">{note}</p></CardContent></Card>;
}
