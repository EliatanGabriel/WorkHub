import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FolderKanban,
  Bug,
  ChevronRight,
  FileText,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FormSelect } from "@/components/shared/form-select";
import { Badge } from "@/components/ui/badge";
import { DashboardGreeting } from "@/components/dashboard/dashboard-greeting";
import { getGeneralDashboard, type PendingItem, type SpaceKey } from "@/modules/dashboard/general-service";
import { getSettings } from "@/modules/settings/service";

export const dynamic = "force-dynamic";

const spaceMeta: Record<SpaceKey, { label: string; href: string; tone: string; soft: string; icon: React.ComponentType<{ className?: string }> }> = {
  work: { label: "Trabalho", href: "/work", tone: "text-blue-600", soft: "bg-blue-500/10 text-blue-700", icon: Briefcase },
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

export default async function GeneralDashboard({ searchParams }: { searchParams?: Promise<{ period?: string; space?: string }> }) {
  const sp = (await searchParams) ?? {};
  const period = ["7d", "30d", "90d"].includes(sp.period ?? "") ? sp.period! : "7d";
  const rawSpace = sp.space ?? "";
  const spaceFilter = rawSpace === "work" ? "work" : "all";
  const [data, settings] = await Promise.all([
    getGeneralDashboard({ period, activitySpace: spaceFilter, activityLimit: 12 }),
    getSettings().catch(() => null),
  ]);
  const profileName = settings?.profile?.name && settings.profile.name !== "WorkHub" ? settings.profile.name : "Eliatan";

  const now = new Date();
  const fullDate = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" }).format(now);
  const capitalizedDate = fullDate.charAt(0).toUpperCase() + fullDate.slice(1);

  const metrics = [
    { label: "Projetos ativos", value: data.workSummary.activeProjects, hint: "Trabalho", href: "/projects", icon: FolderKanban, tone: "bg-blue-500/10 text-blue-600" },
    { label: "Tarefas pendentes", value: data.workSummary.pendingTasks, hint: "Trabalho", href: "/tasks", icon: CheckCircle2, tone: "bg-emerald-500/10 text-emerald-600" },
    { label: "Bugs abertos", value: data.workSummary.openBugs, hint: "Qualidade", href: "/bugs", icon: Bug, tone: "bg-red-500/10 text-red-600" },
    { label: "Compromissos hoje", value: data.upcoming.length, hint: "Agenda de trabalho", href: "/calendar", icon: CalendarDays, tone: "bg-sky-500/10 text-sky-600" },
  ];

  return (
    <div className="space-y-6">
      <header className="rounded-2xl border bg-gradient-to-r from-blue-500/10 via-background to-orange-500/10 p-5 md:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Central de comando</p>
            <DashboardGreeting
              name={profileName}
              fallbackHour={now.getHours()}
              as="h1"
              className="text-2xl font-semibold tracking-tight md:text-3xl"
            />
            <p className="text-sm text-muted-foreground">{capitalizedDate}. Aqui está o panorama real do seu trabalho.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border bg-background/80 px-3 py-1.5 text-xs text-muted-foreground">
              <Clock3 className="size-3.5" /> {data.today}
            </span>
            <Link href="/work" className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">Trabalho</Link>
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

        <SpaceCard title="Relatórios" href="/reports" icon={FileText} tone="bg-sky-500/10 text-sky-600">
          <StatRow label="Total de relatórios cadastrados" value={data.reportSummary.total} href="/reports" />
          <StatRow label="Relatórios criados neste mês" value={data.reportSummary.createdThisMonth} href="/reports" />
          <StatRow
            label="Última atividade registrada"
            value={data.reportSummary.lastActivityRegisteredAt ? formatDateTime(data.reportSummary.lastActivityRegisteredAt) : "—"}
            href="/reports"
          />
        </SpaceCard>

      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
            <div>
              <CardTitle className="text-base">Central de pendências</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Itens que merecem atenção, com acesso direto ao registro.</p>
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
                <p className="mt-1 text-xs text-muted-foreground">O trabalho está sem atrasos ou vencimentos próximos detectados.</p>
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
              <p className="mt-1 text-xs text-muted-foreground">Linha do tempo consolidada (somente leitura). Cada item leva ao registro de origem.</p>
            </div>
            <form className="flex flex-wrap items-center gap-2">
              <FormSelect name="period" defaultValue={period} ariaLabel="Período" triggerClassName="h-9 w-24 text-xs" options={[{ value: "7d", label: "7 dias" }, { value: "30d", label: "30 dias" }, { value: "90d", label: "90 dias" }]} />
              <FormSelect name="space" defaultValue={spaceFilter} ariaLabel="Espaço" triggerClassName="h-9 w-44 text-xs" options={[{ value: "all", label: "Todas as atividades" }, { value: "work", label: "Trabalho" }]} />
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
            <p className="text-xs text-muted-foreground">Eventos de hoje da agenda de trabalho.</p>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.upcoming.length ? data.upcoming.map((event) => {
              const meta = spaceMeta.work;
              return (
                <Link key={event.instanceId} href={`/calendar?event=${event.eventId}`} className="flex items-start gap-3 rounded-lg border p-3 hover:bg-muted/40">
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
          <p className="text-xs text-muted-foreground">Acesse o espaço de trabalho para gerenciar registros. O dashboard geral apenas consolida e direciona.</p>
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