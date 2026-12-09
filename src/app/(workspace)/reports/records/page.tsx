import Link from "next/link";
import { FilePlus2, FolderOpen, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ActivityReportCategoryIcon } from "@/components/reports/activity-report-category";
import { formatDate, formatDateTime } from "@/lib/dates";
import { activityReportCategoryValues } from "@/lib/db/schema";
import { isActivityReportCategory, listActivityReports } from "@/modules/reports/activity-service";

function formatActivityDate(value: string) {
  return formatDate(`${value}T12:00:00`);
}

export default async function ActivityReportsPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; category?: string }>;
}) {
  const sp = (await searchParams) ?? {};
  const q = sp.q?.trim() ?? "";
  const category = sp.category && isActivityReportCategory(sp.category) ? sp.category : "";
  const reports = await listActivityReports({ q, category });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">Registros</h2>
          <p className="text-sm text-muted-foreground">Pesquisas, visitas, reuniões, acompanhamentos e atividades gerais.</p>
        </div>
        <Button render={<Link href="/reports/records/new" />}>
          <FilePlus2 className="size-4" /> Novo relatório
        </Button>
      </div>

      <form className="grid gap-2 rounded-xl border bg-card p-3 sm:grid-cols-[1fr_200px_auto]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden={true} />
          <Input name="q" defaultValue={q} placeholder="Pesquisar por título" className="pl-9" />
        </div>
        <select name="category" defaultValue={category} className="h-9 rounded-md border bg-background px-3 text-sm" aria-label="Filtrar por categoria">
          <option value="">Todas as categorias</option>
          {activityReportCategoryValues.map((value) => <option key={value} value={value}>{value}</option>)}
        </select>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>

      <div className="space-y-2">
        {reports.map((report) => (
          <article key={report.id} className="rounded-xl border bg-card p-4 transition-colors hover:bg-muted/30">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
                    <ActivityReportCategoryIcon category={report.category} className="size-3.5" />
                    {report.category}
                  </span>
                  <span className="text-xs text-muted-foreground">Atividade: {formatActivityDate(report.activityDate)}</span>
                </div>
                <Link href={`/reports/records/${report.id}`} className="block font-semibold hover:underline">{report.title}</Link>
                {report.description && <p className="line-clamp-3 whitespace-pre-wrap text-sm text-muted-foreground">{report.description}</p>}
                <p className="text-[11px] text-muted-foreground">
                  Criado {formatDateTime(report.createdAt)} · atualizado {formatDateTime(report.updatedAt)}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button type="button" variant="ghost" size="sm" render={<Link href={`/reports/records/${report.id}`} />}>
                  <FolderOpen className="size-4" /> Abrir
                </Button>
                <Button type="button" variant="ghost" size="sm" render={<Link href={`/reports/records/${report.id}/edit`} />}>Editar</Button>
              </div>
            </div>
          </article>
        ))}

        {reports.length === 0 && (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <FilePlus2 className="mx-auto size-7 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Nenhum relatório encontrado</p>
            <p className="mt-1 text-xs text-muted-foreground">Ajuste os filtros ou crie um novo relatório.</p>
          </div>
        )}
      </div>
    </div>
  );
}
