import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ReportFilters } from "@/components/reports/report-filters";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { CountBarChart, DistributionPie } from "@/components/reports/report-charts-lazy";
import { ReportTable } from "@/components/reports/report-table";
import { parseReportFilters } from "@/modules/reports/filters";
import { getDashboardData, getReportFilterOptions } from "@/modules/reports/service";
import { formatDateTime } from "@/lib/dates";
import Link from "next/link";

export default async function ReportsOverviewPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const filters = parseReportFilters(sp);
  const [data, options] = await Promise.all([
    getDashboardData(filters),
    getReportFilterOptions({ projectId: filters.projectId, planId: filters.planId }),
  ]);
  const qs = new URLSearchParams(Object.entries(sp).filter(([,v])=>v) as [string,string][]).toString();
  const exportHref = `/api/reports/export?report=overview${qs ? `&${qs}` : ""}`;
  return (
    <div className="space-y-4">
      <TutorialHint
        id="reports"
        title="Como usar Relatórios"
        steps={[
          { title: "Filtrar", description: "Use os filtros de projeto, status, prioridade e período para refinar os dados." },
          { title: "Visualizar", description: "Analise métricas, gráficos e tabelas por projeto, demanda, QA e produtividade." },
          { title: "Exportar", description: "Clique em 'Exportar CSV' para baixar os dados filtrados." },
        ]}
      />
      <div className="flex justify-end gap-2"><Link href={exportHref} className="rounded-md border px-3 py-2 text-sm hover:bg-accent">Exportar CSV</Link><Link href="/api/export/pdf?type=overview" className="rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm hover:bg-accent">Exportar PDF</Link></div>
      <ReportFilters {...options} />
      <div className="grid gap-4 md:grid-cols-4">
        <Metric title="Projetos ativos" value={data.projects.active} note={`${data.projects.total} total`} />
        <Metric title="Demandas abertas" value={data.demands.open} note={`${data.demands.total} total`} />
        <Metric title="Taxa aprovação QA" value={`${data.qa.approvalRate}%`} note={`${data.qa.totalExecutions} execuções`} />
        <Metric title="Tarefas atrasadas" value={data.organization.overdue} note={`${data.organization.pending} pendentes`} />
        <Metric title="Cobertura de casos" value={`${data.qa.coverageRate}%`} note={`${data.qa.coveredCases}/${data.qa.totalCases} casos`} />
        <Metric title="Bugs antigos" value={data.qa.oldBugs} note={`${data.qa.openBugs} bugs abertos`} />
        <Metric title="Retestes" value={data.qa.retests} note={`${data.qa.retestRate}% das execuções`} />
        <Metric title="Bugs vinculados" value={data.qa.linkedBugs} note="Demandas ligadas a execuções" />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <CountBarChart title="Projetos por status" data={data.projects.byStatus} />
        <CountBarChart title="Demandas por status" data={data.demands.byStatus} />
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
