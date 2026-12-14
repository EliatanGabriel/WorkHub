import Link from "next/link";
import { BarChart3, CalendarDays } from "lucide-react";
import { getDashboardSnapshot, normalizeAnalyticsPeriod, type AnalyticsPeriod } from "@/modules/dashboard/service";
import { getDashboardSettings } from "@/modules/dashboard/actions";
import { getSettings } from "@/modules/settings/service";
import { formatDate } from "@/lib/dates";
import { DashboardGreeting } from "@/components/dashboard/dashboard-greeting";
import { AnalyticsDashboard } from "@/components/dashboard/analytics-dashboard";
import { DashboardEmptyNote, DaySummary, UpcomingPanel } from "@/components/dashboard/dashboard-widgets";

const WEEKDAY = new Intl.DateTimeFormat("pt-BR", { weekday: "long" });

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

type SearchParams = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value ?? undefined;
}

export default async function DashboardPage({ searchParams }: { searchParams?: Promise<SearchParams> }) {
  const sp = (await searchParams) ?? {};
  const period: AnalyticsPeriod = normalizeAnalyticsPeriod(firstParam(sp.period));
  const customFrom = firstParam(sp.from);
  const customTo = firstParam(sp.to);

  const [snapshot, dashboardSettings, settings] = await Promise.all([
    getDashboardSnapshot({ period, from: customFrom, to: customTo }),
    getDashboardSettings(),
    getSettings().catch(() => null),
  ]);
  const profileName = settings?.profile?.name && settings.profile.name !== "WorkHub" ? settings.profile.name : "Eliatan";
  const visible = new Set<string>(dashboardSettings.widgets);
  const showActivity = visible.has("activity");
  const showAgenda = visible.has("agenda");
  const dateChip = `${capitalize(WEEKDAY.format(snapshot.today.date))}, ${formatDate(snapshot.today.date)}`;

  return (
    <div className="space-y-4">
      <header className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <DashboardGreeting name={profileName} fallbackHour={new Date().getHours()} as="p" className="text-sm font-medium text-muted-foreground" />
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Analytics / Visão geral</h1>
          <p className="mt-1 text-sm text-muted-foreground">Indicadores e análises da sua produtividade.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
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

      <AnalyticsDashboard
        snapshot={snapshot}
        period={period}
        customFrom={customFrom}
        customTo={customTo}
        showRecentActivity={showActivity}
      />

      {/* Preserved existing dashboard functionality */}
      {visible.has("summary") && <DaySummary snapshot={snapshot} />}

      {showAgenda && <UpcomingPanel snapshot={snapshot} />}

      {visible.size === 0 && <DashboardEmptyNote />}
    </div>
  );
}
