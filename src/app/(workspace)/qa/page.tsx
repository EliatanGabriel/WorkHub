import Link from "next/link";
import { ClipboardList, FlaskConical, ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DashboardGreeting } from "@/components/dashboard/dashboard-greeting";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { QaFilters } from "@/components/qa/qa-filters";
import { QaKpiGrid, QaRecentExecutions, QaRecentPlans, QaResultsPanel } from "@/components/qa/qa-dashboard";
import { listProjects } from "@/modules/projects/service";
import {
  getQaDashboard,
  listQaCaseCategories,
  listQaExecutions,
  listQaPlanSummaries,
  listQaSuites,
} from "@/modules/qa/service";

type Search = {
  projectId?: string;
  planId?: string;
  suiteId?: string;
  priority?: string;
  category?: string;
  result?: string;
  from?: string;
  to?: string;
};

export default async function QAPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const from = sp.from ? new Date(`${sp.from}T00:00:00`) : undefined;
  const to = sp.to ? new Date(`${sp.to}T23:59:59`) : undefined;
  const filters = {
    projectId: sp.projectId,
    planId: sp.planId,
    suiteId: sp.suiteId,
    priority: sp.priority,
    category: sp.category,
    result: sp.result,
  };

  const [projects, planSummaries, suites, categories, dashboard, executions] = await Promise.all([
    listProjects(),
    listQaPlanSummaries(),
    listQaSuites(),
    listQaCaseCategories({ projectId: sp.projectId, planId: sp.planId, suiteId: sp.suiteId }),
    getQaDashboard({ ...filters, from, to }),
    listQaExecutions({ ...filters, from, to, limit: 8 }),
  ]);

  const plansForFeed = planSummaries
    .filter((plan) => (!sp.projectId || plan.projectId === sp.projectId) && (!sp.planId || plan.id === sp.planId))
    .slice(0, 6);
  const filtersActive = Boolean(sp.projectId || sp.planId || sp.suiteId || sp.priority || sp.category || sp.result || sp.from || sp.to);
  const plansFiltered = Boolean(sp.projectId || sp.planId);

  return (
    <div className="space-y-5">
      <TutorialHint
        id="qa"
        title="Como usar a Central de QA"
        steps={[
          { title: "Criar plano", description: "Defina projeto, objetivo e escopo. Depois organize o trabalho em suítes." },
          { title: "Cadastrar casos", description: "Registre passos, resultado esperado e critérios de aceite de cada caso." },
          { title: "Executar e acompanhar", description: "Execute casos, registre resultados e acompanhe aprovação, falhas e bugs." },
        ]}
      />

      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <DashboardGreeting
            name="Eliatan"
            fallbackHour={new Date().getHours()}
            as="h1"
            className="text-2xl font-semibold tracking-tight"
          />
          <p className="mt-1 flex items-center gap-2 text-sm font-medium">
            <FlaskConical className="size-4 text-primary" />
            Central de QA
          </p>
          <p className="text-sm text-muted-foreground">Planos, casos, execuções e qualidade dos testes.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" render={<Link href="/qa/plans" />}>
            <ClipboardList className="size-4" />
            Planos
          </Button>
          <Button variant="outline" render={<Link href="/qa/cases" />}>
            <ListChecks className="size-4" />
            Casos
          </Button>
          <Button render={<Link href="/qa/plans/new" />}>
            <Plus className="size-4" />
            Novo plano
          </Button>
        </div>
      </header>

      <QaFilters
        projects={projects.map((project) => ({ id: project.id, name: project.name }))}
        plans={planSummaries.map((plan) => ({ id: plan.id, name: plan.name, projectId: plan.projectId }))}
        suites={suites.map((suite) => ({ id: suite.id, name: suite.name, planId: suite.planId }))}
        categories={categories}
        defaults={sp}
      />

      <QaKpiGrid data={dashboard} />

      <QaResultsPanel data={dashboard} filtersActive={filtersActive} />

      <div className="grid gap-4 lg:grid-cols-2">
        <QaRecentPlans plans={plansForFeed} hasAnyPlans={planSummaries.length > 0} filtersActive={plansFiltered} />
        <QaRecentExecutions executions={executions} hasCases={dashboard.totalCases > 0} filtersActive={filtersActive} />
      </div>
    </div>
  );
}
