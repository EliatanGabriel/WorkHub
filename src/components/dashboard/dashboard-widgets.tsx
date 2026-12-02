import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Bug,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  Clock,
  FlaskConical,
  FolderKanban,
  GitBranch,
  Inbox,
  LayoutTemplate,
  ListChecks,
  ListTodo,
  ShieldCheck,
  Target,
  Timer,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/dates";
import type { DashboardSnapshot } from "@/modules/dashboard/service";
import type { RecentActivity } from "@/modules/reports/service";

const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { weekday: "long" });
const SHORT_MONTH = new Intl.DateTimeFormat("pt-BR", { month: "short" });
const TIME = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function plural(count: number, singular: string, pluralForm: string) {
  return count === 1 ? singular : pluralForm;
}

function joinList(parts: string[]) {
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} e ${parts[parts.length - 1]}`;
}

function greetingFor(hour: number) {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function dayMessage(counts: DashboardSnapshot["today"]["counts"]) {
  const parts: string[] = [];
  if (counts.tasks > 0) parts.push(`${counts.tasks} ${plural(counts.tasks, "tarefa", "tarefas")} para concluir hoje`);
  if (counts.demands > 0) parts.push(`${counts.demands} ${plural(counts.demands, "demanda", "demandas")} com prazo hoje`);
  if (counts.events > 0) parts.push(`${counts.events} ${plural(counts.events, "compromisso", "compromissos")} na agenda`);
  if (counts.overdue > 0) parts.push(`${counts.overdue} ${plural(counts.overdue, "tarefa atrasada", "tarefas atrasadas")}`);
  if (parts.length === 0) {
    if (counts.completed > 0) {
      return `${counts.completed} ${plural(counts.completed, "tarefa concluída", "tarefas concluídas")} hoje. Nenhuma pendência restante.`;
    }
    return "Seu dia está livre de pendências.";
  }
  return `Você tem ${joinList(parts)}.`;
}

const ACTIVITY_ICON: Record<string, LucideIcon> = {
  project: FolderKanban,
  milestone: Target,
  demand: ListTodo,
  task: CheckSquare,
  task_dependency: GitBranch,
  knowledge_note: BookOpen,
  qa_execution: FlaskConical,
  qa_run: FlaskConical,
  goal: Target,
  inbox_item: Inbox,
  task_recurrence: Clock,
  task_occurrences: Clock,
  timer: Timer,
  time_entry: Timer,
  release: GitBranch,
  bug: Bug,
  template: LayoutTemplate,
};

const ACTIVITY_TONE: Record<string, string> = {
  project: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
  milestone: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400",
  demand: "bg-violet-500/10 text-violet-600 dark:text-violet-400",
  task: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  knowledge_note: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  qa_execution: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
  qa_run: "bg-cyan-500/10 text-cyan-600 dark:text-cyan-400",
  goal: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
  inbox_item: "bg-teal-500/10 text-teal-600 dark:text-teal-400",
  release: "bg-pink-500/10 text-pink-600 dark:text-pink-400",
  bug: "bg-red-500/10 text-red-600 dark:text-red-400",
  template: "bg-slate-500/10 text-slate-600 dark:text-slate-400",
  timer: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
  time_entry: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
};

const PRIORITY_DOT: Record<string, string> = {
  CRITICA: "bg-red-500",
  ALTA: "bg-amber-500",
  MEDIA: "bg-blue-500",
  BAIXA: "bg-slate-400",
};

export function DaySummary({ snapshot }: { snapshot: DashboardSnapshot }) {
  const { today, profileName, generatedAt } = snapshot;
  const name = profileName && profileName !== "WorkHub" ? `, ${profileName}` : "";
  const greeting = `${greetingFor(generatedAt.getHours())}${name}`;
  const dateLabel = `${capitalize(WEEKDAY.format(today.date))} · ${formatDate(today.date)}`;

  const stats: { label: string; value: number; hint: string; href: string; icon: LucideIcon; warn?: boolean }[] = [
    { label: "Compromissos", value: today.counts.events, hint: "hoje", href: "/calendar", icon: CalendarDays },
    { label: "Tarefas", value: today.counts.tasks, hint: "para hoje", href: "/tasks", icon: ListChecks },
    { label: "Prazos", value: today.counts.demands, hint: "de demandas", href: "/demands", icon: Clock },
    { label: "Atrasadas", value: today.counts.overdue, hint: "requer atenção", href: "/tasks", icon: AlertTriangle, warn: today.counts.overdue > 0 },
  ];

  return (
    <Card className="border-border/60">
      <CardContent className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <CalendarDays className="size-3.5" />
            {dateLabel}
          </div>
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl">{greeting}</h2>
          <p className="max-w-2xl text-sm text-muted-foreground">{dayMessage(today.counts)}</p>
          {today.counts.overdue > 0 && (
            <div className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-amber-500/10 px-2 py-1 text-xs font-medium text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-3.5 shrink-0" />
              <span className="truncate">
                {today.overduePreview.length > 0
                  ? `Atrasadas: ${today.overduePreview.join(", ")}${today.counts.overdue > today.overduePreview.length ? "…" : ""}`
                  : `${today.counts.overdue} ${plural(today.counts.overdue, "tarefa atrasada", "tarefas atrasadas")}`}
              </span>
            </div>
          )}
        </div>

        <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4 lg:w-[420px]">
          {stats.map((stat) => (
            <Link
              key={stat.label}
              href={stat.href}
              className={cn(
                "rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5 transition-colors hover:bg-muted/60",
                stat.warn && "border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10",
              )}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <stat.icon className="size-3.5" />
                {stat.label}
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className={cn("text-xl font-semibold tabular-nums", stat.warn && "text-amber-600 dark:text-amber-400")}>
                  {stat.value}
                </span>
                <span className="truncate text-[10px] text-muted-foreground">{stat.hint}</span>
              </div>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

type KpiItem = {
  label: string;
  value: number | string;
  note?: string;
  href: string;
  icon: LucideIcon;
  warn?: boolean;
  progress?: number;
};

export function KpiGroups({ snapshot }: { snapshot: DashboardSnapshot }) {
  const { productivity, work, quality } = snapshot.kpis;

  const groups: { title: string; description: string; icon: LucideIcon; items: KpiItem[] }[] = [
    {
      title: "Produtividade",
      description: "Tarefas e prazos",
      icon: ListChecks,
      items: [
        { label: "Pendentes", value: productivity.pending, note: "a fazer ou em andamento", href: "/tasks", icon: ListChecks },
        { label: "Concluídas", value: productivity.completed, note: "total registrado", href: "/tasks", icon: CheckCircle2 },
        {
          label: "Atrasadas",
          value: productivity.overdue,
          note: productivity.overdue > 0 ? "precisam de atenção" : "nada vencido",
          href: "/tasks",
          icon: AlertTriangle,
          warn: productivity.overdue > 0,
        },
      ],
    },
    {
      title: "Projetos e demandas",
      description: "Trabalho em andamento",
      icon: FolderKanban,
      items: [
        {
          label: "Projetos ativos",
          value: work.activeProjects,
          note: `${work.completedProjects} concluídos de ${work.totalProjects}`,
          href: "/projects",
          icon: FolderKanban,
        },
        { label: "Demandas abertas", value: work.openDemands, note: "backlog, a fazer e revisão", href: "/demands", icon: ListTodo },
        { label: "Em andamento", value: work.inProgressDemands, note: "demandas ativas", href: "/demands", icon: Activity },
      ],
    },
    {
      title: "Qualidade",
      description: "Bugs e testes",
      icon: FlaskConical,
      items: [
        { label: "Bugs registrados", value: quality.bugs, note: `${quality.openBugs} em aberto`, href: "/bugs", icon: Bug, warn: quality.openBugs > 0 },
        { label: "Execuções de QA", value: quality.qaExecutions, note: "total de execuções", href: "/qa", icon: FlaskConical },
        {
          label: "Aprovação QA",
          value: `${quality.approvalRate}%`,
          note: quality.qaExecutions > 0 ? `${quality.approved} aprovadas · ${quality.reproved} reprovadas` : "sem execuções",
          href: "/qa",
          icon: ShieldCheck,
          progress: quality.approvalRate,
        },
      ],
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {groups.map((group) => (
        <Card key={group.title} className="h-full">
          <CardHeader className="flex flex-row items-center gap-2.5 pb-3">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <group.icon className="size-4" />
            </div>
            <div className="min-w-0">
              <CardTitle className="text-sm font-semibold">{group.title}</CardTitle>
              <p className="text-xs text-muted-foreground">{group.description}</p>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {group.items.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="-mx-2 flex flex-col rounded-lg px-2 py-2 transition-colors hover:bg-muted/60"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <item.icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate text-sm">{item.label}</span>
                  </div>
                  <div className="text-right">
                    <span className={cn("block text-lg font-semibold leading-none tabular-nums", item.warn && "text-amber-600 dark:text-amber-400")}>
                      {item.value}
                    </span>
                    {item.note && <span className="mt-1 block max-w-[180px] truncate text-[11px] text-muted-foreground">{item.note}</span>}
                  </div>
                </div>
                {item.progress !== undefined && (
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${item.progress}%` }} />
                  </div>
                )}
              </Link>
            ))}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export function ActivityFeed({ activities }: { activities: RecentActivity[] }) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Activity className="size-4 text-muted-foreground" />
          Atividades recentes
        </CardTitle>
        <Link href="/activity" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          Ver todas <ArrowRight className="size-3" />
        </Link>
      </CardHeader>
      <CardContent className="pt-0">
        {activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-1.5 py-10 text-center">
            <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Activity className="size-4" />
            </div>
            <p className="text-sm font-medium">Nenhuma atividade ainda</p>
            <p className="max-w-[240px] text-xs text-muted-foreground">As ações realizadas no WorkHub aparecerão aqui.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border/60">
            {activities.map((item) => {
              const Icon = ACTIVITY_ICON[item.entityType] ?? Activity;
              const tone = ACTIVITY_TONE[item.entityType] ?? "bg-muted text-muted-foreground";
              const content = (
                <span className="block text-sm leading-snug text-foreground group-hover:text-primary">{item.text}</span>
              );
              return (
                <li key={item.id} className="flex items-start gap-3 py-2.5 first:pt-1 last:pb-1">
                  <div className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg", tone)}>
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    {item.href ? (
                      <Link href={item.href} className="group block">
                        {content}
                      </Link>
                    ) : (
                      content
                    )}
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{formatDateTime(item.date)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function UpcomingPanel({ snapshot }: { snapshot: DashboardSnapshot }) {
  const { events, deadlines } = snapshot.upcoming;

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="size-4 text-muted-foreground" />
          Agenda e prazos
        </CardTitle>
        <Link href="/calendar" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
          Calendário <ArrowRight className="size-3" />
        </Link>
      </CardHeader>
      <CardContent className="space-y-4 pt-0">
        <section className="space-y-1">
          <h3 className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Próximos compromissos</h3>
          {events.length === 0 ? (
            <p className="px-1 py-2 text-sm text-muted-foreground">Nenhum compromisso próximo.</p>
          ) : (
            <ul className="space-y-0.5">
              {events.map((event) => (
                <li key={event.id}>
                  <Link href={`/calendar?event=${event.id}`} className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60">
                    <div className="flex w-10 shrink-0 flex-col items-center rounded-md bg-muted/60 py-1">
                      <span className="text-[9px] font-medium uppercase leading-none text-muted-foreground">{SHORT_MONTH.format(event.startAt).replace(".", "")}</span>
                      <span className="mt-0.5 text-sm font-semibold leading-none tabular-nums">{event.startAt.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{event.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {TIME.format(event.startAt)}
                        {event.endAt ? `–${TIME.format(event.endAt)}` : ""}
                        {event.project ? ` · ${event.project}` : ""}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="border-t border-border/60" />

        <section className="space-y-1">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Prazos importantes</h3>
            <Link href="/tasks" className="text-[11px] font-medium text-primary hover:underline">
              Ver tarefas
            </Link>
          </div>
          {deadlines.length === 0 ? (
            <p className="px-1 py-2 text-sm text-muted-foreground">Nenhum prazo próximo.</p>
          ) : (
            <ul className="space-y-0.5">
              {deadlines.map((item) => (
                <li key={`${item.kind}-${item.id}`}>
                  <Link href={item.href} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-muted/60">
                    <span className={cn("size-2 shrink-0 rounded-full", PRIORITY_DOT[item.priority] ?? "bg-slate-400")} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{item.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {formatDate(item.dueDate)}
                        {item.dueTime ? ` · ${item.dueTime}` : ""} · {item.kind === "task" ? "Tarefa" : "Demanda"}
                        {item.context ? ` · ${item.context}` : ""}
                      </p>
                    </div>
                    <Badge variant="outline" className="shrink-0 text-[10px]">
                      {item.kind === "task" ? "Tarefa" : "Demanda"}
                    </Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  );
}

export function DashboardEmptyNote() {
  return (
    <Card>
      <CardContent className="flex flex-col items-center justify-center gap-1.5 py-10 text-center">
        <div className="flex size-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <BarChart3 className="size-4" />
        </div>
        <p className="text-sm font-medium">Nenhum widget selecionado</p>
        <p className="text-xs text-muted-foreground">Escolha os painéis que deseja ver em Configurações.</p>
      </CardContent>
    </Card>
  );
}
