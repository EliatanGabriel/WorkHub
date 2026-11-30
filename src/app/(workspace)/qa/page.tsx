import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listProjects } from "@/modules/projects/service";
import { getQaDashboard, listQaExecutions, listQaPlans } from "@/modules/qa/service";
import { formatDateTime } from "@/lib/dates";

export default async function QAPage({ searchParams }: { searchParams: Promise<{ projectId?: string; from?: string; to?: string }> }) {
  const sp = await searchParams;
  const from = sp.from ? new Date(`${sp.from}T00:00:00`) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59`) : undefined;
  const [projects, dash, plans, executions] = await Promise.all([
    listProjects(),
    getQaDashboard({ projectId: sp.projectId, from, to }),
    listQaPlans({ projectId: sp.projectId }),
    listQaExecutions({ projectId: sp.projectId, from, to, limit: 8 }),
  ]);
  const recent = executions;
  const cards = [["Casos", dash.totalCases], ["Aprovados", dash.APROVADO], ["Reprovados", dash.REPROVADO], ["Bloqueados", dash.BLOQUEADO], ["Não executados", dash.NAO_EXECUTADO], ["Execuções", dash.totalExecutions], ["Aprovação", `${dash.approvalRate}%`], ["Bugs de testes", dash.bugsFromTests]] as const;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div><h1 className="text-2xl font-semibold tracking-tight">Central de QA</h1><p className="text-sm text-muted-foreground">Planos, casos, execuções e indicadores reais.</p></div>
        <div className="flex gap-2"><Button variant="outline" render={<Link href="/qa/plans" />}>Planos</Button><Button variant="outline" render={<Link href="/qa/cases" />}>Casos</Button><Button render={<Link href="/qa/plans/new" />}><Plus className="size-4" />Novo plano</Button></div>
      </div>

      <Card><CardContent className="pt-6">
        <form className="flex flex-wrap gap-3 items-end">
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Projeto</label>
            <select name="projectId" defaultValue={sp.projectId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todos</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">De</label><Input type="date" name="from" defaultValue={sp.from ?? ""} /></div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Até</label><Input type="date" name="to" defaultValue={sp.to ?? ""} /></div>
          <Button type="submit" variant="secondary">Filtrar</Button>
        </form>
      </CardContent></Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([label, value]) => <Card key={label}><CardContent className="pt-6"><div className="text-2xl font-semibold">{value}</div><p className="text-xs text-muted-foreground">{label}</p></CardContent></Card>)}</div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle className="text-base">Planos recentes</CardTitle></CardHeader><CardContent className="space-y-2">{plans.slice(0,6).map(({plan, project}) => <div key={plan.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0"><div><Link href={`/qa/plans/${plan.id}`} className="font-medium hover:underline">{plan.name}</Link><div className="text-xs text-muted-foreground">{project?.name ?? "—"} · {plan.status}</div></div></div>)}{plans.length===0 && <p className="text-sm text-muted-foreground">Nenhum plano.</p>}</CardContent></Card>
        <Card><CardHeader><CardTitle className="text-base">Execuções recentes</CardTitle></CardHeader><CardContent className="space-y-2">{recent.map(({execution, case: c}) => <div key={execution.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0"><div><Link href={`/qa/executions/${execution.id}`} className="font-medium hover:underline">{c?.code ?? "Caso"} · {execution.result}</Link><div className="text-xs text-muted-foreground">{formatDateTime(execution.executedAt)}</div></div></div>)}{recent.length===0 && <p className="text-sm text-muted-foreground">Nenhuma execução.</p>}</CardContent></Card>
      </div>
    </div>
  );
}
