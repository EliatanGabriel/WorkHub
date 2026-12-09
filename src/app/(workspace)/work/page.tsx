import Link from "next/link";
import { BarChart3, CalendarDays } from "lucide-react";
import { getDashboardSnapshot } from "@/modules/dashboard/service";
import { getDashboardSettings } from "@/modules/dashboard/actions";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { DashboardGreeting } from "@/components/dashboard/dashboard-greeting";
import {
  ActivityFeed,
  DashboardEmptyNote,
  DaySummary,
  KpiGroups,
  UpcomingPanel,
} from "@/components/dashboard/dashboard-widgets";
import { TaskFlowChart, WorkMixChart } from "@/components/dashboard/dashboard-charts";

const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { weekday: "long" });

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default async function DashboardPage() {
  const [snapshot, dashboardSettings] = await Promise.all([
    getDashboardSnapshot(),
    getDashboardSettings(),
  ]);
  const visible = new Set<string>(dashboardSettings.widgets);
  const showActivity = visible.has("activity");
  const showAgenda = visible.has("agenda");
  const dateChip = `${capitalize(WEEKDAY.format(snapshot.today.date))}, ${formatDate(snapshot.today.date)}`;

  return (
    <div className="space-y-5">
      <TutorialHint
        id="dashboard"
        title="Bem-vindo ao WorkHub"
        steps={[
          { title: "Resumo do dia", description: "Veja o que precisa de atenção hoje: tarefas, prazos, compromissos e atrasos." },
          { title: "Indicadores", description: "Acompanhe produtividade, projetos, demandas e qualidade em um só lugar." },
          { title: "Análises e agenda", description: "Entenda seu fluxo de trabalho e consulte as próximas atividades." },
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
          <p className="text-sm text-muted-foreground">Visão geral da sua produtividade.</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-md border border-border/60 bg-card px-2.5 py-1.5 text-xs text-muted-foreground sm:inline-flex">
            <CalendarDays className="size-3.5" />
            {dateChip}
          </span>
          <Link
            href="/reports"
            className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <BarChart3 className="size-4" />
            Relatórios
          </Link>
        </div>
      </header>

      {visible.has("summary") && <DaySummary snapshot={snapshot} />}
      {visible.has("metrics") && <KpiGroups snapshot={snapshot} />}

      {visible.has("charts") && (
        <div className="grid gap-4 xl:grid-cols-5">
          <div className="xl:col-span-3">
            <TaskFlowChart data={snapshot.charts.flow} hasData={snapshot.charts.hasFlowData} />
          </div>
          <div className="xl:col-span-2">
            <WorkMixChart data={snapshot.charts.openItems} hasData={snapshot.charts.hasOpenItems} />
          </div>
        </div>
      )}

      {(showActivity || showAgenda) && (
        <div className={cn("grid gap-4", showActivity && showAgenda && "lg:grid-cols-2 xl:grid-cols-3")}>
          {showActivity && (
            <div className={cn(showAgenda && "xl:col-span-2")}>
              <ActivityFeed activities={snapshot.recent} />
            </div>
          )}
          {showAgenda && (
            <div>
              <UpcomingPanel snapshot={snapshot} />
            </div>
          )}
        </div>
      )}

      {visible.size === 0 && <DashboardEmptyNote />}
    </div>
  );
}
