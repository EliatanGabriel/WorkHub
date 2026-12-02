"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, Filter, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type QaFilterValues = {
  projectId: string;
  planId: string;
  suiteId: string;
  priority: string;
  category: string;
  result: string;
  from: string;
  to: string;
};

type Option = { id: string; name: string };
type PlanOption = Option & { projectId: string };
type SuiteOption = Option & { planId: string };

const controlClass = "h-9 w-full min-w-0 rounded-md border bg-background px-3 text-sm";
const labelClass = "text-xs font-medium text-muted-foreground";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="min-w-0 space-y-1.5">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function QaFilters({
  projects,
  plans,
  suites,
  categories,
  defaults,
}: {
  projects: Option[];
  plans: PlanOption[];
  suites: SuiteOption[];
  categories: string[];
  defaults: Partial<QaFilterValues>;
}) {
  const [values, setValues] = useState<QaFilterValues>({
    projectId: defaults.projectId ?? "",
    planId: defaults.planId ?? "",
    suiteId: defaults.suiteId ?? "",
    priority: defaults.priority ?? "",
    category: defaults.category ?? "",
    result: defaults.result ?? "",
    from: defaults.from ?? "",
    to: defaults.to ?? "",
  });

  const advancedCount = [values.suiteId, values.priority, values.category, values.from, values.to].filter(Boolean).length;
  const activeCount = Object.values(values).filter(Boolean).length;
  const [showAdvanced, setShowAdvanced] = useState(advancedCount > 0);

  const planOptions = useMemo(
    () => plans.filter((plan) => !values.projectId || plan.projectId === values.projectId),
    [plans, values.projectId],
  );

  const suiteOptions = useMemo(() => {
    if (values.planId) return suites.filter((suite) => suite.planId === values.planId);
    if (values.projectId) {
      const planIds = new Set(plans.filter((plan) => plan.projectId === values.projectId).map((plan) => plan.id));
      return suites.filter((suite) => planIds.has(suite.planId));
    }
    return suites;
  }, [suites, plans, values.planId, values.projectId]);

  const update = (patch: Partial<QaFilterValues>) => setValues((current) => ({ ...current, ...patch }));

  const onProjectChange = (projectId: string) => {
    setValues((current) => {
      const selectedPlan = plans.find((plan) => plan.id === current.planId);
      const nextPlanId = selectedPlan && projectId && selectedPlan.projectId !== projectId ? "" : current.planId;
      const selectedSuite = suites.find((suite) => suite.id === current.suiteId);
      const suitePlan = selectedSuite ? plans.find((plan) => plan.id === selectedSuite.planId) : null;
      const suiteValid = !!selectedSuite && (nextPlanId ? selectedSuite.planId === nextPlanId : !projectId || suitePlan?.projectId === projectId);
      return { ...current, projectId, planId: nextPlanId, suiteId: suiteValid ? current.suiteId : "" };
    });
  };

  const onPlanChange = (planId: string) => {
    const plan = plans.find((item) => item.id === planId);
    setValues((current) => {
      const selectedSuite = suites.find((suite) => suite.id === current.suiteId);
      return {
        ...current,
        planId,
        projectId: plan ? plan.projectId : current.projectId,
        suiteId: selectedSuite && (!planId || selectedSuite.planId === planId) ? current.suiteId : "",
      };
    });
  };

  return (
    <Card className="border-border/60">
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-medium">
            <SlidersHorizontal className="size-4 text-muted-foreground" />
            Filtros
            {activeCount > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {activeCount} {activeCount === 1 ? "ativo" : "ativos"}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {activeCount > 0 && (
              <Button variant="ghost" size="sm" render={<Link href="/qa" />}>
                <RotateCcw className="size-3.5" />
                Limpar
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAdvanced((open) => !open)}
              aria-expanded={showAdvanced}
              aria-controls="qa-advanced-filters"
            >
              {showAdvanced ? "Menos filtros" : "Filtros avançados"}
              {advancedCount > 0 && !showAdvanced && (
                <span className="rounded-full bg-muted px-1.5 text-[10px] font-semibold text-muted-foreground">{advancedCount}</span>
              )}
              <ChevronDown className={cn("size-3.5 transition-transform", showAdvanced && "rotate-180")} />
            </Button>
          </div>
        </div>

        <form method="get" action="/qa" className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Field label="Projeto">
              <select name="projectId" value={values.projectId} onChange={(event) => onProjectChange(event.target.value)} className={controlClass}>
                <option value="">Todos os projetos</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </Field>

            <Field label="Plano">
              <select name="planId" value={values.planId} onChange={(event) => onPlanChange(event.target.value)} className={controlClass}>
                <option value="">Todos os planos</option>
                {planOptions.map((plan) => (
                  <option key={plan.id} value={plan.id}>{plan.name}</option>
                ))}
              </select>
            </Field>

            <Field label="Resultado">
              <select name="result" value={values.result} onChange={(event) => update({ result: event.target.value })} className={controlClass}>
                <option value="">Todos os resultados</option>
                <option value="APROVADO">Aprovado</option>
                <option value="REPROVADO">Reprovado</option>
                <option value="BLOQUEADO">Bloqueado</option>
                <option value="NAO_EXECUTADO">Não executado</option>
              </select>
            </Field>
          </div>

          <div id="qa-advanced-filters" className={cn("grid gap-3 border-t border-border/60 pt-3 sm:grid-cols-2 xl:grid-cols-5", !showAdvanced && "hidden")}>
            <Field label="Suíte">
              <select name="suiteId" value={values.suiteId} onChange={(event) => update({ suiteId: event.target.value })} className={controlClass}>
                <option value="">Todas as suítes</option>
                {suiteOptions.map((suite) => (
                  <option key={suite.id} value={suite.id}>{suite.name}</option>
                ))}
              </select>
            </Field>

            <Field label="Prioridade">
              <select name="priority" value={values.priority} onChange={(event) => update({ priority: event.target.value })} className={controlClass}>
                <option value="">Todas as prioridades</option>
                <option value="BAIXA">Baixa</option>
                <option value="MEDIA">Média</option>
                <option value="ALTA">Alta</option>
                <option value="CRITICA">Crítica</option>
              </select>
            </Field>

            <Field label="Categoria">
              <select name="category" value={values.category} onChange={(event) => update({ category: event.target.value })} className={controlClass}>
                <option value="">Todas as categorias</option>
                {categories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </Field>

            <Field label="Data inicial">
              <Input type="date" name="from" value={values.from} onChange={(event) => update({ from: event.target.value })} className="h-9 w-full min-w-0" />
            </Field>

            <Field label="Data final">
              <Input type="date" name="to" value={values.to} onChange={(event) => update({ to: event.target.value })} className="h-9 w-full min-w-0" />
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
            <p className="text-[11px] text-muted-foreground">Os indicadores e as listas respeitam os filtros aplicados.</p>
            <Button type="submit" size="sm">
              <Filter className="size-3.5" />
              Aplicar filtros
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
