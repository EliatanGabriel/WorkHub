import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FolderKanban, ListTodo, Bug, FlaskConical, CheckCircle2, Clock, AlertTriangle, CalendarDays, BarChart3 } from "lucide-react";
import { getDashboardData } from "@/modules/reports/service";
import { formatDateTime } from "@/lib/dates";
import { CountBarChart, DistributionPie } from "@/components/reports/report-charts-lazy";
import { getDashboardSettings } from "@/modules/dashboard/actions";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

export default async function DashboardPage() {
  const [data, dashboardSettings] = await Promise.all([getDashboardData(), getDashboardSettings()]);
  const visible = new Set<string>(dashboardSettings.widgets);
  const metrics = [
    { title: "Projetos ativos", value: String(data.projects.active), icon: FolderKanban, note: `${data.projects.total} total / ${data.projects.completed} concluídos` },
    { title: "Demandas abertas", value: String(data.demands.open), icon: ListTodo, note: `${data.demands.inProgress} em andamento / ${data.demands.review} em revisão` },
    { title: "Bugs registrados", value: String(data.demands.bugs), icon: Bug, note: `${data.demands.total} demandas totais` },
    { title: "Execuções QA", value: String(data.qa.totalExecutions), icon: FlaskConical, note: `${data.qa.NAO_EXECUTADO} não executados` },
    { title: "Taxa de aprovação QA", value: `${data.qa.approvalRate}%`, icon: CheckCircle2, note: `${data.qa.APROVADO} aprovados / ${data.qa.REPROVADO} reprovados` },
    { title: "Tarefas atrasadas", value: String(data.organization.overdue), icon: Clock, note: `${data.organization.pending} pendentes / ${data.organization.completed} concluídas` },
  ];

  return (
    <div className="space-y-6">
      <TutorialHint
        id="dashboard"
        title="Bem-vindo ao WorkHub"
        steps={[
          { title: "Visão geral", description: "Este dashboard mostra métricas em tempo real: projetos, demandas, bugs, QA e tarefas." },
          { title: "Widgets", description: "Personalize os widgets exibidos em Configurações > Widgets do dashboard." },
          { title: "Relatórios", description: "Acesse Relatórios para análises detalhadas por projeto, demanda, QA e produtividade." },
        ]}
      />
      <div className="flex items-center justify-between gap-4">
        <div><h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1><p className="text-sm text-muted-foreground">Visão gerencial com dados reais do WorkHub.</p></div>
        <div className="flex items-center gap-2"><Badge variant="secondary">Fase 5</Badge><Link href="/reports" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-accent"><BarChart3 className="size-4" />Relatórios</Link></div>
      </div>
      {visible.has("metrics") && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map((metric) => (
          <Card key={metric.title}><CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2"><CardTitle className="text-sm font-medium">{metric.title}</CardTitle><metric.icon className="size-4 text-muted-foreground" /></CardHeader><CardContent><div className="text-2xl font-bold">{metric.value}</div><p className="text-xs text-muted-foreground">{metric.note}</p></CardContent></Card>
        ))}
      </div>}
      <div className="grid gap-4 xl:grid-cols-2">
        {visible.has("priorityChart") && <DistributionPie title="Demandas por prioridade" data={data.demands.byPriority} />}
        {visible.has("qaChart") && <CountBarChart title="Resultados QA" data={data.qa.byResult} />}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {visible.has("activity") && <Card><CardHeader><CardTitle className="flex items-center gap-2"><AlertTriangle className="size-4" />Atividades recentes</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
          {data.recent.length === 0 ? <p className="text-muted-foreground">Nenhuma atividade registrada.</p> : data.recent.map((l) => <div key={l.id} className="border-b pb-2 last:border-0"><div>{l.href ? <Link href={l.href} className="hover:underline">{l.text}</Link> : l.text}</div><div className="text-xs text-muted-foreground">{formatDateTime(l.date)}</div></div>)}
        </CardContent></Card>}
        {visible.has("events") && <Card><CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays className="size-4" />Próximos compromissos</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
          {data.organization.nextEvents.length === 0 ? <p className="text-muted-foreground">Nenhum compromisso futuro.</p> : data.organization.nextEvents.map((e) => <div key={e.id} className="border-b pb-2 last:border-0"><Link href={`/calendar?event=${e.id}`} className="hover:underline font-medium">{e.title}</Link><div className="text-xs text-muted-foreground">{formatDateTime(e.startAt)}{e.project ? ` · ${e.project}` : ""}</div></div>)}
        </CardContent></Card>}
      </div>
      {visible.size === 0 && <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Nenhum widget selecionado. Escolha widgets em Configurações.</CardContent></Card>}
    </div>
  );
}
