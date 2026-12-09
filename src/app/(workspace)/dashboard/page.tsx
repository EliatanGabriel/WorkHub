import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Flame,
  FolderKanban,
  GraduationCap,
  ListTodo,
  Target,
  UserRound,
  Wallet,
  Bug,
  Activity,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getGeneralDashboard, type PendingItem, type SpaceKey } from "@/modules/dashboard/general-service";
import { formatMinor } from "@/modules/finance/money";

export const dynamic = "force-dynamic";

function greetingFor(hour: number) {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

const spaceMeta: Record<SpaceKey, { label: string; href: string; tone: string; soft: string; icon: React.ComponentType<{ className?: string }> }> = {
  work: { label: "Trabalho", href: "/work", tone: "text-blue-600", soft: "bg-blue-500/10 text-blue-700", icon: Briefcase },
  personal: { label: "Organização pessoal", href: "/personal", tone: "text-emerald-600", soft: "bg-emerald-500/10 text-emerald-700", icon: UserRound },
  growth: { label: "Desenvolvimento pessoal", href: "/growth", tone: "text-violet-600", soft: "bg-violet-500/10 text-violet-700", icon: GraduationCap },
  finance: { label: "Finanças", href: "/finance", tone: "text-orange-600", soft: "bg-orange-500/10 text-orange-700", icon: Wallet },
};

const urgencyMeta: Record<PendingItem["urgency"], { label: string; className: string }> = {
  overdue: { label: "Atrasado", className: "bg-red-500/10 text-red-700 border-red-200" },
  today: { label: "Hoje", className: "bg-amber-500/10 text-amber-700 border-amber-200" },
  soon: { label: "Em breve", className: "bg-blue-500/10 text-blue-700 border-blue-200" },
  normal: { label: "Normal", className: "bg-muted text-muted-foreground" },
};

const priorityMeta: Record<PendingItem["priority"], string> = {
  critical: "Crítica",
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

function formatDateLabel(dateKey: string) {
  const d = new Date(`${dateKey}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(d).replace(".", "");
}

function formatDateTime(value: string | Date) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(d);
}

function formatTime(value: string | Date) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(d);
}

function MetricCard({ label, value, hint, href, icon: Icon, tone }: { label: string; value: string | number; hint?: string; href: string; icon: React.ComponentType<{ className?: string }>; tone: string }) {
  return (
    <Link href={href} className="group rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className={`rounded-lg p-2 ${tone}`}>
          <Icon className="size-4" />
        </div>
      </div>
    </Link>
  );
}

function SpaceCard({ title, href, icon: Icon, tone, children }: { title: string; href: string; icon: React.ComponentType<{ className?: string }>; tone: string; children: React.ReactNode }) {
  return (
    <Card className="h-full border-border/70">
      <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
        <div className="flex items-center gap-2.5">
          <div className={`rounded-lg p-2 ${tone}`}><Icon className="size-4" /></div>
          <CardTitle className="text-base">{title}</CardTitle>
        </div>
        <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          Abrir espaço <ArrowRight className="size-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function StatRow({ label, value, href, valueClass }: { label: string; value: string | number; href?: string; valueClass?: string }) {
  const inner = (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium tabular-nums ${valueClass ?? ""}`}>{value}</span>
    </div>
  );
  return href ? <Link href={href} className="block rounded-md px-2 -mx-2 hover:bg-muted/60">{inner}</Link> : <div className="px-2 -mx-2">{inner}</div>;
}

function PendingBadge({ item }: { item: PendingItem }) {
  const urg = urgencyMeta[item.urgency];
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${urg.className}`}>{urg.label}</span>;
}

function buildHref(base: string, params: Record<string, string | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) { if (v) sp.set(k, v); }
  const q = sp.toString();
  return q ? `${base}?${q}` : base;
}

export default async function GeneralDashboard({ searchParams }: { searchParams?: Promise<{ period?: string; space?: string }> }) {
  const sp = (await searchParams) ?? {};
  const period = ["7d", "30d", "90d"].includes(sp.period ?? "") ? sp.period! : "7d";
  const spaceFilter = ["all", "work", "personal", "growth", "finance"].includes(sp.space ?? "") ? sp.space! : "all";
  const data = await getGeneralDashboard({ period, activitySpace: spaceFilter, activityLimit: 12 });

  const now = new Date();
  const greeting = greetingFor(now.getHours());
  const fullDate = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(now);
  const capitalizedDate = fullDate.charAt(0).toUpperCase() + fullDate.slice(1);

  const metrics = [
    { label: "Projetos ativos", value: data.workSummary.activeProjects, hint: "Trabalho", href: "/projects", icon: FolderKanban, tone: "bg-blue-500/10 text-blue-600" },
    { label: "Tarefas pendentes", value: data.workSummary.pendingTasks + data.personalSummary.pendingTasks, hint: `${data.workSummary.pendingTasks} trabalho · ${data.personalSummary.pendingTasks} pessoal`, href: "/tasks", icon: CheckCircle2, tone: "bg-emerald-500/10 text-emerald-600" },
    { label: "Demandas em aberto", value: data.workSummary.openDemands, hint: `${data.workSummary.inProgress} em andamento`, href: "/demands", icon: ListTodo, tone: "bg-violet-500/10 text-violet-600" },
    { label: "Bugs abertos", value: data.workSummary.openBugs, hint: "Qualidade", href: "/bugs", icon: Bug, tone: "bg-red-500/10 text-red-600" },
    { label: "Metas ativas", value: data.growthSummary.activeGoals, hint: `${data.growthSummary.averageGoalProgress}% progresso médio`, href: "/growth/goals", icon: Target, tone: "bg-indigo-500/10 text-indigo-600" },
    { label: "Hábitos pendentes", value: data.personalSummary.habitsPending, hint: `${data.personalSummary.habitsDone} concluídos hoje`, href: "/personal/habits", icon: Flame, tone: "bg-amber-500/10 text-amber-600" },
    { label: "Saldo consolidado", value: formatMinor(data.financeSummary.totalBalanceMinor), hint: "Contas e carteiras", href: "/finance/accounts", icon: Wallet, tone: "bg-orange-500/10 text-orange-600" },
    { label: "Compromissos hoje", value: data.upcoming.length, hint: `${data.workEventsCount} trabalho · ${data.personalEventsCount} pessoal`, href: "/calendar", icon: CalendarDays, tone: "bg-sky-500/10 text-sky-600" },
  ];

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border bg-gradient-to-r from-blue-500/10 via-background to-orange-500/10 p-5 md:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Central de comando</p>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{greeting}</h1>
            <p className="text-sm text-muted-foreground">{capitalizedDate}. Aqui está o panorama real dos seus espaços.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5" /> {data.today}
            </span>
            <Link href="/work" className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">Trabalho</Link>
            <Link href="/personal" className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">Pessoal</Link>
            <Link href="/growth" className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">Desenvolvimento</Link>
            <Link href="/finance" className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">Finanças</Link>
          </div>
        </div>
      </header>

      <section aria-label="Indicadores gerais" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => <MetricCard key={m.label} {...m} />)}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <SpaceCard title="Resumo do Trabalho" href="/work" icon={Briefcase} tone="bg-blue-500/10 text-blue-600">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Projetos ativos</p><p className="mt-1 text-xl font-semibold">{data.workSummary.activeProjects}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Tarefas pendentes</p><p className="mt-1 text-xl font-semibold">{data.workSummary.pendingTasks}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Demandas abertas</p><p className="mt-1 text-xl font-semibold">{data.workSummary.openDemands}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Bugs abertos</p><p className="mt-1 text-xl font-semibold">{data.workSummary.openBugs}</p></div>
          </div>
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Atividades recentes do trabalho</p>
            {data.workSummary.recent.length ? data.workSummary.recent.map((item) => (
              <Link key={item.id} href={item.href ?? "/work/activity"} className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60">
                <span className="truncate text-muted-foreground">{item.text}</span>
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              </Link>
            )) : <p className="px-2 py-2 text-sm text-muted-foreground">Nenhuma atividade recente.</p>}
          </div>
        </SpaceCard>

        <SpaceCard title="Organização pessoal" href="/personal" icon={UserRound} tone="bg-emerald-500/10 text-emerald-600">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Tarefas do dia</p><p className="mt-1 text-xl font-semibold">{data.personalSummary.todayTasks}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Tarefas atrasadas</p><p className="mt-1 text-xl font-semibold">{data.personalSummary.overdueTasks}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Próximos eventos</p><p className="mt-1 text-xl font-semibold">{data.personalSummary.upcomingEvents}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Hábitos pendentes</p><p className="mt-1 text-xl font-semibold">{data.personalSummary.habitsPending}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Hábitos concluídos</p><p className="mt-1 text-xl font-semibold">{data.personalSummary.habitsDone}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Progresso diário</p><p className="mt-1 text-xl font-semibold">{data.personalSummary.dailyProgress}%</p></div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between px-2"><p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Progresso de hoje</p><span className="text-xs text-muted-foreground">{data.personalSummary.dailyProgress}%</span></div>
            <div className="mx-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, data.personalSummary.dailyProgress)}%` }} /></div>
          </div>
        </SpaceCard>

        <SpaceCard title="Desenvolvimento pessoal" href="/growth" icon={GraduationCap} tone="bg-violet-500/10 text-violet-600">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Metas em andamento</p><p className="mt-1 text-xl font-semibold">{data.growthSummary.activeGoals}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Progresso médio</p><p className="mt-1 text-xl font-semibold">{data.growthSummary.averageGoalProgress}%</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Estudos programados</p><p className="mt-1 text-xl font-semibold">{data.growthSummary.scheduledStudies}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Tempo de estudo</p><p className="mt-1 text-xl font-semibold">{Math.floor(data.growthSummary.studyMinutes / 60)}h {data.growthSummary.studyMinutes % 60}m</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Projetos pessoais</p><p className="mt-1 text-xl font-semibold">{data.growthSummary.activeProjects}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Próximos prazos</p><p className="mt-1 text-xl font-semibold">{data.growthSummary.nextDeadlines.length}</p></div>
          </div>
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Próximos prazos de metas</p>
            {data.growthSummary.nextDeadlines.length ? data.growthSummary.nextDeadlines.map((g) => (
              <Link key={g.id} href="/growth/goals" className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60">
                <span className="truncate">{g.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{g.dueDate ? formatDateLabel(g.dueDate) : "—"} · {g.progress}%</span>
              </Link>
            )) : <p className="px-2 py-2 text-sm text-muted-foreground">Nenhum prazo próximo.</p>}
          </div>
        </SpaceCard>

        <SpaceCard title="Finanças" href="/finance" icon={Wallet} tone="bg-orange-500/10 text-orange-600">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Saldo consolidado</p><p className="mt-1 text-lg font-semibold">{formatMinor(data.financeSummary.totalBalanceMinor)}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Resultado do mês</p><p className={`mt-1 text-lg font-semibold ${data.financeSummary.resultMinor >= 0 ? "text-emerald-600" : "text-red-600"}`}>{formatMinor(data.financeSummary.resultMinor)}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Receitas do mês</p><p className="mt-1 text-lg font-semibold text-emerald-600">{formatMinor(data.financeSummary.incomeMinor)}</p></div>
            <div className="rounded-lg bg-muted/40 p-3"><p className="text-xs text-muted-foreground">Despesas do mês</p><p className="mt-1 text-lg font-semibold text-red-600">{formatMinor(data.financeSummary.expensesMinor)}</p></div>
          </div>
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Próximos vencimentos</p>
            <StatRow label="Contas a pagar pendentes" value={data.financeSummary.payablesCount} href="/finance/payables" />
            {data.financeSummary.nextDue.length ? data.financeSummary.nextDue.map((p) => (
              <Link key={p.id} href="/finance/payables" className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-muted/60">
                <span className="truncate">{p.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateLabel(p.dueDate)} · {formatMinor(p.amountMinor)}</span>
              </Link>
            )) : <p className="px-2 py-2 text-sm text-muted-foreground">Nenhum vencimento próximo.</p>}
          </div>
        </SpaceCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-base">Central de pendências</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Itens que merecem atenção, com origem preservada e acesso direto ao espaço correto.</p>
            </div>
            <Badge variant="outline">{data.pending.length} itens</Badge>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.pending.length ? data.pending.map((item) => {
              const meta = spaceMeta[item.space];
              return (
                <Link key={item.id} href={item.href} className="flex flex-col gap-2 rounded-lg border p-3 transition hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <PendingBadge item={item} />
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.soft}`}>{meta.label}</span>
                      <span className="text-[10px] text-muted-foreground">{item.kind}</span>
                    </div>
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.date ? `Data: ${formatDateLabel(item.date)}` : "Sem data"}
                      {item.detail ? ` · ${item.detail}` : ""}
                      {` · Prioridade ${priorityMeta[item.priority]}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-medium text-primary">
                    Abrir <ArrowRight className="size-3.5" />
                  </div>
                </Link>
              );
            }) : (
              <div className="rounded-lg border border-dashed p-8 text-center">
                <CheckCircle2 className="mx-auto size-8 text-emerald-500" />
                <p className="mt-2 text-sm font-medium">Nenhuma pendência crítica no momento</p>
                <p className="mt-1 text-xs text-muted-foreground">Os espaços estão sem atrasos ou vencimentos próximos detectados.</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Alertas importantes</CardTitle>
            <p className="text-xs text-muted-foreground">O que precisa de ação mais rápida.</p>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.alerts.length ? data.alerts.map((item) => (
              <Link key={item.id} href={item.href} className="block rounded-lg border p-3 hover:bg-muted/40">
                <div className="flex items-start gap-2">
                  <AlertTriangle className={`mt-0.5 size-4 shrink-0 ${item.urgency === "overdue" ? "text-red-500" : "text-amber-500"}`} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{item.kind} · {spaceMeta[item.space].label}</p>
                  </div>
                </div>
              </Link>
            )) : <p className="text-sm text-muted-foreground">Nenhum alerta importante.</p>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <CardTitle className="text-base">Atividades recentes</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Linha do tempo consolidada (somente leitura). Cada item leva ao registro ou espaço de origem.</p>
            </div>
            <form className="flex flex-wrap items-center gap-2">
              <select name="period" defaultValue={period} className="h-9 rounded-md border bg-background px-2 text-xs">
                <option value="7d">7 dias</option>
                <option value="30d">30 dias</option>
                <option value="90d">90 dias</option>
              </select>
              <select name="space" defaultValue={spaceFilter} className="h-9 rounded-md border bg-background px-2 text-xs">
                <option value="all">Todos os espaços</option>
                <option value="work">Trabalho</option>
                <option value="personal">Pessoal</option>
                <option value="growth">Desenvolvimento</option>
                <option value="finance">Finanças</option>
              </select>
              <button type="submit" className="h-9 rounded-md border bg-background px-3 text-xs font-medium hover:bg-muted">Filtrar</button>
            </form>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.activities.length ? data.activities.map((item) => {
              const meta = spaceMeta[item.space];
              const Icon = meta.icon;
              return (
                <Link key={item.id} href={item.href ?? meta.href} className="flex items-start gap-3 rounded-lg border p-3 hover:bg-muted/40">
                  <div className={`mt-0.5 rounded-lg p-2 ${meta.soft}`}><Icon className="size-4" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">{item.text}</p>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {meta.label} · {item.entityType} · {item.action} · {formatDateTime(item.dateIso)}
                    </p>
                  </div>
                  <ArrowRight className="mt-1 size-4 shrink-0 text-muted-foreground" />
                </Link>
              );
            }) : (
              <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                Nenhuma atividade encontrada para o filtro selecionado.
              </div>
            )}
            {data.activityTotal > data.activities.length && (
              <p className="pt-1 text-xs text-muted-foreground">Mostrando {data.activities.length} de {data.activityTotal} atividades no período.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Próximos compromissos</CardTitle>
              <Link href="/calendar" className="text-xs font-medium text-primary hover:underline">Agenda</Link>
            </div>
            <p className="text-xs text-muted-foreground">Eventos de hoje consolidados de trabalho e pessoal.</p>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.upcoming.length ? data.upcoming.map((event) => {
              const isPersonal = event.calendarId === "calendar-personal-life";
              const meta = isPersonal ? spaceMeta.personal : spaceMeta.work;
              return (
                <Link key={event.instanceId} href={isPersonal ? `/personal/calendar?event=${event.eventId}` : `/calendar?event=${event.eventId}`} className="flex items-start gap-3 rounded-lg border p-3 hover:bg-muted/40">
                  <div className={`rounded-md px-2 py-1 text-center text-[10px] font-medium ${meta.soft}`}>
                    <div>{event.allDay ? "Dia" : formatTime(event.startAt)}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{event.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{meta.label}{event.endAt && !event.allDay ? ` · até ${formatTime(event.endAt)}` : ""}</p>
                  </div>
                </Link>
              );
            }) : <p className="text-sm text-muted-foreground">Nenhum compromisso para hoje.</p>}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Navegação rápida</CardTitle>
          <p className="text-xs text-muted-foreground">Acesse cada espaço para gerenciar registros. O dashboard geral apenas consolida e direciona.</p>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {(Object.keys(spaceMeta) as SpaceKey[]).map((key) => {
            const meta = spaceMeta[key];
            const Icon = meta.icon;
            return (
              <Link key={key} href={meta.href} className="flex items-center justify-between rounded-xl border p-4 hover:bg-muted/40">
                <div className="flex items-center gap-3">
                  <div className={`rounded-lg p-2 ${meta.soft}`}><Icon className="size-4" /></div>
                  <div>
                    <p className="text-sm font-medium">{meta.label}</p>
                    <p className="text-xs text-muted-foreground">Abrir espaço</p>
                  </div>
                </div>
                <ArrowRight className="size-4 text-muted-foreground" />
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}