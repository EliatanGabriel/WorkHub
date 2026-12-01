import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { listProjects } from "@/modules/projects/service";
import { getQaDashboard, listQaCases, listQaExecutions, listQaPlans, listQaSuites } from "@/modules/qa/service";
import { formatDateTime } from "@/lib/dates";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";

type Search = {
  projectId?: string; planId?: string; suiteId?: string;
  priority?: string; category?: string; result?: string; from?: string; to?: string;
};

export default async function QAPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const from = sp.from ? new Date(`${sp.from}T00:00:00`) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59`) : undefined;
  const filters = { projectId: sp.projectId, planId: sp.planId, suiteId: sp.suiteId, priority: sp.priority, category: sp.category, result: sp.result };
  const [projects, plans, suites, cases, dash, executions] = await Promise.all([
    listProjects(),
    listQaPlans({ projectId: sp.projectId }),
    listQaSuites({ planId: sp.planId }),
    listQaCases({ projectId: sp.projectId, planId: sp.planId, suiteId: sp.suiteId }),
    getQaDashboard({ ...filters, from, to }),
    listQaExecutions({ ...filters, from, to, limit: 8 }),
  ]);
  const suitesForProject = suites.filter((s) => !sp.projectId || plans.some(({ plan }) => plan.id === s.planId));
  const categories = [...new Set(cases.map(({ case: c }) => c.category).filter((v): v is string => !!v))].sort();
  const recent = executions;
  const cards = [
    ["Casos", dash.totalCases], ["Aprovados", dash.APROVADO], ["Reprovados", dash.REPROVADO],
    ["Bloqueados", dash.BLOQUEADO], ["Não executados", dash.NAO_EXECUTADO],
    ["Execuções realizadas", dash.executedCases], ["Aprovação", `${dash.approvalRate}%`],
    ["Bugs de testes", dash.bugsFromTests],
  ] as const;

  return (
    <div className="space-y-6">
      <TutorialHint
        id="qa"
        title="Como usar QA"
        steps={[
          { title: "Criar plano", description: "Crie um plano de teste com suítes e casos de teste." },
          { title: "Executar", description: "Execute os casos e registre resultados (aprovado/reprovado)." },
          { title: "Bugs", description: "Falhas geram bugs automaticamente vinculados à execução." },
        ]}
      />
      <div className="flex items-center justify-between gap-4">
        <div><h1 className="text-2xl font-semibold tracking-tight">Central de QA</h1><p className="text-sm text-muted-foreground">Planos, casos, execuções realizadas e indicadores reais.</p></div>
        <div className="flex gap-2"><Button variant="outline" render={<Link href="/qa/plans" />}>Planos</Button><Button variant="outline" render={<Link href="/qa/cases" />}>Casos</Button><Button render={<Link href="/qa/plans/new" />}><Plus className="size-4" />Novo plano</Button></div>
      </div>

      <Card><CardContent className="pt-6">
        <form className="flex flex-wrap gap-3 items-end">
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Projeto</label>
            <select name="projectId" defaultValue={sp.projectId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todos</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Plano</label>
            <select name="planId" defaultValue={sp.planId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todos</option>{plans.map(({ plan }) => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Suíte</label>
            <select name="suiteId" defaultValue={sp.suiteId ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todas</option>{suitesForProject.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Prioridade</label>
            <select name="priority" defaultValue={sp.priority ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todas</option><option value="BAIXA">Baixa</option><option value="MEDIA">Média</option><option value="ALTA">Alta</option><option value="CRITICA">Crítica</option></select>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Categoria</label>
            <select name="category" defaultValue={sp.category ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todas</option>{categories.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Resultado</label>
            <select name="result" defaultValue={sp.result ?? ""} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Todos</option><option value="APROVADO">Aprovado</option><option value="REPROVADO">Reprovado</option><option value="BLOQUEADO">Bloqueado</option><option value="NAO_EXECUTADO">Não executado</option></select>
          </div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">De</label><Input type="date" name="from" defaultValue={sp.from ?? ""} /></div>
          <div className="space-y-1"><label className="text-xs text-muted-foreground">Até</label><Input type="date" name="to" defaultValue={sp.to ?? ""} /></div>
          <Button type="submit" variant="secondary">Filtrar</Button>
        </form>
      </CardContent></Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([label, value]) => <Card key={label}><CardContent className="pt-6"><div className="text-2xl font-semibold">{value}</div><p className="text-xs text-muted-foreground">{label}</p></CardContent></Card>)}</div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Planos recentes</CardTitle></CardHeader><CardContent className="space-y-2">{plans.slice(0,6).map(({plan, project}) => <div key={plan.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0"><div><Link href={`/qa/plans/${plan.id}`} className="font-medium hover:underline">{plan.name}</Link><div className="text-xs text-muted-foreground">{project?.name ?? "—"} · {plan.status}</div></div></div>)}{plans.length===0 && <p className="text-sm text-muted-foreground">Nenhum plano.</p>}</CardContent></Card>
        <Card><CardHeader><CardTitle>Execuções recentes</CardTitle></CardHeader><CardContent className="space-y-2">{recent.map(({execution, case: c, version}) => <div key={execution.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0"><div><Link href={`/qa/executions/${execution.id}`} className="font-medium hover:underline">{c?.code ?? "Caso"} · {execution.result}</Link><div className="text-xs text-muted-foreground">{formatDateTime(execution.executedAt)}{version?.name ? ` · ${version.name}` : ""}{execution.gitBranch ? ` · ${execution.gitBranch}` : ""}</div></div></div>)}{recent.length===0 && <p className="text-sm text-muted-foreground">Nenhuma execução.</p>}</CardContent></Card>
      </div>
    </div>
  );
}
