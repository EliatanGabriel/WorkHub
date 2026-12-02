import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Ban,
  Bug,
  CheckCircle2,
  CircleSlash2,
  ClipboardList,
  FlaskConical,
  ListChecks,
  PlayCircle,
  ShieldCheck,
  TrendingUp,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatDateTime } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { QaDashboardData, QaExecutionListItem, QaPlanSummary } from "@/modules/qa/service";

type ResultKey = "APROVADO" | "REPROVADO" | "BLOQUEADO" | "NAO_EXECUTADO";

const RESULT_STYLE: Record<ResultKey, { label: string; icon: LucideIcon; iconClass: string; dot: string; badge: string; bar: string }> = {
  APROVADO: {
    label: "Aprovado",
    icon: CheckCircle2,
    iconClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    dot: "bg-emerald-500",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
    bar: "bg-emerald-500",
  },
  REPROVADO: {
    label: "Reprovado",
    icon: XCircle,
    iconClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    dot: "bg-rose-500",
    badge: "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-400",
    bar: "bg-rose-500",
  },
  BLOQUEADO: {
    label: "Bloqueado",
    icon: Ban,
    iconClass: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    dot: "bg-amber-500",
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    bar: "bg-amber-500",
  },
  NAO_EXECUTADO: {
    label: "Não executado",
    icon: CircleSlash2,
    iconClass: "bg-muted text-muted-foreground",
    dot: "bg-slate-400",
    badge: "border-border bg-muted/60 text-muted-foreground",
    bar: "bg-slate-400 dark:bg-slate-500",
  },
};

const RESULT_ORDER: ResultKey[] = ["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"];

const PLAN_STATUS: Record<string, { label: string; className: string }> = {
  RASCUNHO: { label: "Rascunho", className: "border-border bg-muted/50 text-muted-foreground" },
  ATIVO: { label: "Ativo", className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" },
  CONCLUIDO: { label: "Concluído", className: "border-primary/30 bg-primary/10 text-primary" },
  ARQUIVADO: { label: "Arquivado", className: "border-border bg-muted/40 text-muted-foreground" },
};

function percentage(value: number, total: number) {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

function QaEmpty({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 py-8 text-center">
      <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-4" />
      </div>
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-[280px] text-xs text-muted-foreground">{description}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
      {children}
      <ArrowRight className="size-3" />
    </Link>
  );
}

/* ------------------------------------------------------------------ */

export function QaKpiGrid({ data }: { data: QaDashboardData }) {
  const considered = data.APROVADO + data.REPROVADO + data.BLOQUEADO;
  const executionPct = (value: number) => percentage(value, data.totalExecutions);
  const approvalTone = data.totalExecutions === 0
    ? "text-muted-foreground"
    : data.approvalRate >= 70
      ? "text-emerald-600 dark:text-emerald-400"
      : data.approvalRate >= 40
        ? "text-amber-600 dark:text-amber-400"
        : "text-rose-600 dark:text-rose-400";

  const items: {
    label: string;
    value: number | string;
    hint: string;
    icon: LucideIcon;
    tone: string;
    valueClass?: string;
    href?: string;
  }[] = [
    {
      label: "Casos",
      value: data.totalCases,
      hint: `${data.totalCases === 1 ? "caso cadastrado" : "casos cadastrados"}`,
      icon: ClipboardList,
      tone: "bg-primary/10 text-primary",
      href: "/qa/cases",
    },
    {
      label: "Aprovados",
      value: data.APROVADO,
      hint: data.totalExecutions > 0 ? `${executionPct(data.APROVADO)}% das execuções` : "sem execuções",
      icon: CheckCircle2,
      tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    },
    {
      label: "Reprovados",
      value: data.REPROVADO,
      hint: data.totalExecutions > 0 ? `${executionPct(data.REPROVADO)}% das execuções` : "sem execuções",
      icon: XCircle,
      tone: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    },
    {
      label: "Bloqueados",
      value: data.BLOQUEADO,
      hint: data.totalExecutions > 0 ? `${executionPct(data.BLOQUEADO)}% das execuções` : "sem execuções",
      icon: Ban,
      tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    },
    {
      label: "Não executados",
      value: data.NAO_EXECUTADO,
      hint: data.totalExecutions > 0 ? `${executionPct(data.NAO_EXECUTADO)}% das execuções` : "sem execuções",
      icon: CircleSlash2,
      tone: "bg-muted text-muted-foreground",
    },
    {
      label: "Execuções",
      value: data.executedCases,
      hint: `${data.totalExecutions} ${data.totalExecutions === 1 ? "registro" : "registros"} no total`,
      icon: PlayCircle,
      tone: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    },
    {
      label: "Aprovação",
      value: `${data.approvalRate}%`,
      hint: considered > 0 ? `${data.APROVADO} de ${considered} avaliadas` : "sem avaliações",
      icon: ShieldCheck,
      tone: "bg-primary/10 text-primary",
      valueClass: approvalTone,
    },
    {
      label: "Bugs de testes",
      value: data.bugsFromTests,
      hint: data.bugsFromTests > 0 ? "originados de execuções" : "nenhum bug originado",
      icon: Bug,
      tone: data.bugsFromTests > 0 ? "bg-rose-500/10 text-rose-600 dark:text-rose-400" : "bg-muted text-muted-foreground",
      href: "/bugs",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
      {items.map((item) => {
        const content = (
          <Card size="sm" className="h-full border-border/60 transition-colors hover:border-border hover:bg-muted/20">
            <CardContent className="p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-medium text-muted-foreground">{item.label}</span>
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", item.tone)}>
                  <item.icon className="size-3.5" />
                </span>
              </div>
              <p className={cn("mt-2 text-xl font-semibold leading-none tabular-nums", item.valueClass)}>{item.value}</p>
              <p className="mt-1.5 truncate text-[10px] text-muted-foreground">{item.hint}</p>
            </CardContent>
          </Card>
        );
        return item.href ? (
          <Link key={item.label} href={item.href} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {content}
          </Link>
        ) : (
          <div key={item.label}>{content}</div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function QaResultsPanel({ data, filtersActive = false }: { data: QaDashboardData; filtersActive?: boolean }) {
  const hasExecutions = data.totalExecutions > 0;

  return (
    <Card className="h-full border-border/60">
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-2">
        <div className="space-y-0.5">
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="size-4 text-muted-foreground" />
            Qualidade dos testes
          </CardTitle>
          <p className="text-xs text-muted-foreground">Distribuição dos resultados e taxa de aprovação.</p>
        </div>
        {hasExecutions && (
          <Badge variant="outline" className="shrink-0 text-[10px] font-normal text-muted-foreground">
            {data.totalExecutions} {data.totalExecutions === 1 ? "execução" : "execuções"}
          </Badge>
        )}
      </CardHeader>
      <CardContent className="pt-1">
        {!hasExecutions ? (
          <QaEmpty
            icon={FlaskConical}
            title={filtersActive ? "Nenhuma execução neste filtro" : "Nenhuma execução registrada"}
            description={
              filtersActive
                ? "Ajuste ou limpe os filtros para visualizar a distribuição dos resultados."
                : data.totalCases > 0
                  ? "Execute um caso de teste para acompanhar a distribuição dos resultados e a taxa de aprovação."
                  : "Crie um plano, cadastre casos e execute testes para visualizar a qualidade do produto."
            }
            action={
              filtersActive ? (
                <Link href="/qa" className="text-xs font-medium text-primary hover:underline">Limpar filtros</Link>
              ) : (
                <Link href={data.totalCases > 0 ? "/qa/cases" : "/qa/plans/new"} className="text-xs font-medium text-primary hover:underline">
                  {data.totalCases > 0 ? "Ir para os casos" : "Criar primeiro plano"}
                </Link>
              )
            }
          />
        ) : (
          <div className="grid items-center gap-5 md:grid-cols-[auto_1fr]">
            <div
              className="mx-auto flex size-28 items-center justify-center rounded-full"
              style={{ background: `conic-gradient(#10b981 ${data.approvalRate * 3.6}deg, var(--muted) 0deg)` }}
              role="img"
              aria-label={`Taxa de aprovação: ${data.approvalRate}%`}
            >
              <div className="flex size-[88px] flex-col items-center justify-center rounded-full bg-card">
                <span className="text-2xl font-semibold leading-none tabular-nums">{data.approvalRate}%</span>
                <span className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground">aprovação</span>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                {RESULT_ORDER.map((key) => {
                  const pct = percentage(data[key], data.totalExecutions);
                  if (pct === 0) return null;
                  return (
                    <div
                      key={key}
                      className={cn("h-full transition-all", RESULT_STYLE[key].bar)}
                      style={{ width: `${pct}%` }}
                      title={`${RESULT_STYLE[key].label}: ${data[key]} (${pct}%)`}
                    />
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {RESULT_ORDER.map((key) => {
                  const style = RESULT_STYLE[key];
                  const pct = percentage(data[key], data.totalExecutions);
                  return (
                    <div key={key} className="rounded-lg border border-border/60 bg-muted/30 p-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-medium text-muted-foreground">
                        <span className={cn("size-1.5 rounded-full", style.dot)} />
                        <span className="truncate">{style.label}</span>
                      </div>
                      <p className="mt-1 text-base font-semibold leading-none tabular-nums">{data[key]}</p>
                      <p className="mt-1 text-[10px] text-muted-foreground">{pct}%</p>
                    </div>
                  );
                })}
              </div>

              <p className="text-[10px] leading-relaxed text-muted-foreground">
                A taxa de aprovação considera aprovados, reprovados e bloqueados. Execuções não executadas ficam fora do cálculo.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

export function QaRecentPlans({
  plans,
  hasAnyPlans,
  filtersActive,
}: {
  plans: QaPlanSummary[];
  hasAnyPlans: boolean;
  filtersActive: boolean;
}) {
  return (
    <Card className="h-full border-border/60">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <ClipboardList className="size-4 text-muted-foreground" />
          Planos recentes
        </CardTitle>
        <CardLink href="/qa/plans">Ver planos</CardLink>
      </CardHeader>
      <CardContent className="pt-0">
        {plans.length === 0 ? (
          <QaEmpty
            icon={ClipboardList}
            title={hasAnyPlans ? "Nenhum plano neste filtro" : "Nenhum plano de teste ainda"}
            description={
              hasAnyPlans
                ? "Ajuste ou limpe os filtros para visualizar outros planos."
                : "Planos organizam suítes, casos e execuções de um projeto. Crie o primeiro para começar."
            }
            action={
              hasAnyPlans ? (
                <Link href="/qa" className="text-xs font-medium text-primary hover:underline">Limpar filtros</Link>
              ) : (
                <Link href="/qa/plans/new" className="text-xs font-medium text-primary hover:underline">Criar primeiro plano</Link>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-border/60">
            {plans.map((plan) => {
              const status = PLAN_STATUS[plan.status] ?? { label: plan.status, className: "border-border bg-muted/50 text-muted-foreground" };
              return (
                <li key={plan.id}>
                  <Link
                    href={`/qa/plans/${plan.id}`}
                    className="group -mx-2 flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/60"
                  >
                    <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <ClipboardList className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium group-hover:text-primary">{plan.name}</p>
                          <p className="truncate text-[11px] text-muted-foreground">{plan.projectName ?? "Sem projeto"}</p>
                        </div>
                        <Badge variant="outline" className={cn("shrink-0 text-[10px]", status.className)}>{status.label}</Badge>
                      </div>
                      <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <ListChecks className="size-3" />
                          {plan.caseCount} {plan.caseCount === 1 ? "caso" : "casos"}
                        </span>
                        <span>{plan.executedCases} executado(s) · {plan.progress}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${plan.progress}%` }} />
                      </div>
                      <p className="text-[10px] text-muted-foreground">Atualizado em {formatDate(plan.updatedAt)}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {plans.length > 0 && filtersActive && (
          <p className="mt-2 border-t border-border/60 pt-2 text-[10px] text-muted-foreground">
            Planos no escopo dos filtros de projeto/plano.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

export function QaRecentExecutions({
  executions,
  hasCases,
  filtersActive,
}: {
  executions: QaExecutionListItem[];
  hasCases: boolean;
  filtersActive: boolean;
}) {
  return (
    <Card className="h-full border-border/60">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="size-4 text-muted-foreground" />
          Execuções recentes
        </CardTitle>
        <CardLink href="/qa/cases">Executar caso</CardLink>
      </CardHeader>
      <CardContent className="pt-0">
        {executions.length === 0 ? (
          <QaEmpty
            icon={Activity}
            title={filtersActive ? "Nenhuma execução neste filtro" : "Nenhuma execução registrada"}
            description={
              filtersActive
                ? "Ajuste ou limpe os filtros para visualizar outras execuções."
                : "Execute casos de teste para registrar resultados, evidências e gerar bugs automaticamente."
            }
            action={
              filtersActive ? (
                <Link href="/qa" className="text-xs font-medium text-primary hover:underline">Limpar filtros</Link>
              ) : (
                <Link href={hasCases ? "/qa/cases" : "/qa/plans/new"} className="text-xs font-medium text-primary hover:underline">
                  {hasCases ? "Ver casos de teste" : "Criar primeiro plano"}
                </Link>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-border/60">
            {executions.map(({ execution, case: testCase, plan, suite, version }) => {
              const style = RESULT_STYLE[execution.result];
              return (
                <li key={execution.id}>
                  <Link
                    href={`/qa/executions/${execution.id}`}
                    className="group -mx-2 flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/60"
                  >
                    <div className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", style.iconClass)}>
                      <style.icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium group-hover:text-primary">{plan?.name ?? "Execução de teste"}</p>
                        <Badge variant="outline" className={cn("shrink-0 text-[10px]", style.badge)}>{style.label}</Badge>
                      </div>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {testCase ? `${testCase.code} · ${testCase.title}` : "Caso não identificado"}
                        {suite ? ` · ${suite.name}` : ""}
                      </p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {formatDateTime(execution.executedAt)}
                        {version?.name ? ` · ${version.name}` : execution.testedVersion ? ` · ${execution.testedVersion}` : ""}
                        {execution.environment ? ` · ${execution.environment}` : ""}
                        {execution.isRetest ? " · Reteste" : ""}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
