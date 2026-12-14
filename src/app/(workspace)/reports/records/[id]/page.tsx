import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Clock3, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { ActivityReportCategoryIcon } from "@/components/reports/activity-report-category";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { formatDate, formatDateTime } from "@/lib/dates";
import { deleteAttachmentAction, uploadAttachmentAction } from "@/modules/attachments/actions";
import { listAttachments } from "@/modules/attachments/service";
import { deleteActivityReportAction } from "@/modules/reports/activity-actions";
import { getActivityReport } from "@/modules/reports/activity-service";

function formatActivityDate(value: string) {
  return formatDate(`${value}T12:00:00`);
}

export default async function ActivityReportDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await getActivityReport(id);
  if (!report) notFound();

  const attachments = await listAttachments("activity_report", id);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground">
              <ActivityReportCategoryIcon category={report.category} className="size-3.5" />
              {report.category}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays className="size-3.5" /> {formatActivityDate(report.activityDate)}
            </span>
          </div>
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{report.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Atividade registrada em {formatActivityDate(report.activityDate)}</p>
          </div>
        </div>

        <div className="flex shrink-0 gap-2">
          <Button type="button" variant="outline" render={<Link href={`/reports/records/${report.id}/edit`} />}>
            <Pencil className="size-4" /> Editar
          </Button>
          <ConfirmDeleteForm action={deleteActivityReportAction.bind(null, report.id)} title="Excluir relatório?" itemLabel={report.title} description="Anexos do relatório também serão removidos." variant="ghost" className="text-destructive hover:text-destructive" />
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><Clock3 className="size-3.5" /> Criado {formatDateTime(report.createdAt)}</span>
        <span>Última atualização {formatDateTime(report.updatedAt)}</span>
      </div>

      <section className="rounded-xl border bg-card p-4 sm:p-5">
        <h3 className="mb-3 text-sm font-semibold">Conteúdo completo</h3>
        {report.description ? (
          <div className="whitespace-pre-wrap text-sm leading-6">{report.description}</div>
        ) : (
          <p className="text-sm text-muted-foreground">Sem conteúdo.</p>
        )}
      </section>

      <AttachmentsPanel
        entityType="activity_report"
        entityId={report.id}
        attachments={attachments}
        uploadAction={uploadAttachmentAction}
        deleteAction={deleteAttachmentAction}
      />

      <Link href="/reports/records" className="inline-block text-sm text-muted-foreground hover:underline">Voltar para relatórios</Link>
    </div>
  );
}
