import Link from "next/link";
import { FileText, FolderOpen, Pencil, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActivityReportCategoryIcon } from "@/components/reports/activity-report-category";
import { ReportsAnalyticsTabs } from "@/components/reports/reports-analytics-tabs";
import { formatDate, formatDateTime } from "@/lib/dates";
import { activityReportCategoryValues } from "@/lib/db/schema";
import { isActivityReportCategory, listActivityReports } from "@/modules/reports/activity-service";

function formatActivityDate(value: string) {
  return formatDate(`${value}T12:00:00`);
}

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

function SummaryItem({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2.5">
      <p className="text-[11px] font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold tracking-tight">{value}</p>
    </div>
  );
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; category?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const q = sp.q?.trim() ?? "";
  const category = sp.category && isActivityReportCategory(sp.category) ? sp.category : "";

  const [reports, allReports] = await Promise.all([
    listActivityReports({ q, category }),
    listActivityReports(),
  ]);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const createdThisMonth = allReports.filter((report) => asDate(report.createdAt) >= monthStart).length;

  const lastActivity = allReports.reduce<(typeof allReports)[number] | null>((latest, report) => {
    if (!latest) return report;
    return asDate(report.createdAt) > asDate(latest.createdAt) ? report : latest;
  }, null);

  const newReport = (
    <Button render={<Link href="/reports/records/new" />} className="shrink-0">
      + Novo relatório
    </Button>
  );

  return (
    <div className="space-y-5">
      <header className="flex justify-end">{newReport}</header>

      <section aria-label="Resumo dos relatórios" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <SummaryItem label="Total de relatórios cadastrados" value={allReports.length} />
        <SummaryItem label="Relatórios criados neste mês" value={createdThisMonth} />
        <SummaryItem label="Última atividade registrada" value={lastActivity ? formatActivityDate(lastActivity.activityDate) : "—"} />
      </section>

      <section className="space-y-3" aria-label="Meus relatórios">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-semibold">Meus relatórios</h2>
        </div>

        {allReports.length > 0 && (
          <form className="grid gap-2 sm:grid-cols-[1fr_200px_auto]" aria-label="Filtrar relatórios">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
              <Input name="q" defaultValue={q} placeholder="Pesquisar por título" className="pl-9" aria-label="Pesquisar por título" />
            </div>
            <select name="category" defaultValue={category} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por categoria">
              <option value="">Todas as categorias</option>
              {activityReportCategoryValues.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
            <Button type="submit" variant="outline">Filtrar</Button>
          </form>
        )}

        {reports.length > 0 ? (
          <div className="space-y-1.5">
            {reports.map((report) => (
              <article key={report.id} className="rounded-lg border bg-card px-3 py-3 transition-colors hover:bg-muted/30">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5">
                        <ActivityReportCategoryIcon category={report.category} className="size-3.5" />
                        {report.category}
                      </span>
                      <span>Atividade {formatActivityDate(report.activityDate)}</span>
                      <span>Atualizado {formatDateTime(report.updatedAt)}</span>
                    </div>
                    <Link href={`/reports/records/${report.id}`} className="block truncate text-sm font-semibold hover:underline">{report.title}</Link>
                  </div>

                  <div className="flex shrink-0 gap-1">
                    <Button type="button" variant="ghost" size="sm" render={<Link href={`/reports/records/${report.id}`} />}>
                      <FolderOpen className="size-4" /> Visualizar
                    </Button>
                    <Button type="button" variant="ghost" size="sm" render={<Link href={`/reports/records/${report.id}/edit`} />}>
                      <Pencil className="size-4" /> Editar
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : allReports.length === 0 ? (
          <div className="rounded-xl border border-dashed px-6 py-10 text-center">
            <div className="mx-auto flex size-10 items-center justify-center rounded-xl bg-muted text-muted-foreground">
              <FileText className="size-5" aria-hidden={true} />
            </div>
            <p className="mt-3 text-sm font-semibold">Você ainda não possui relatórios.</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
              Comece registrando uma pesquisa, visita técnica ou reunião.
            </p>
            <div className="mt-4">
              <Button render={<Link href="/reports/records/new" />}>Criar meu primeiro relatório</Button>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed px-6 py-8 text-center">
            <p className="text-sm font-medium">Nenhum relatório encontrado</p>
            <p className="mt-1 text-xs text-muted-foreground">Ajuste a pesquisa ou a categoria.</p>
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" render={<Link href="/reports" />}>Limpar filtros</Button>
            </div>
          </div>
        )}
      </section>

      <section className="border-t pt-4" aria-label="Análises">
        <ReportsAnalyticsTabs />
      </section>
    </div>
  );
}
