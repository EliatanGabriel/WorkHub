import { notFound } from "next/navigation";
import { ActivityReportForm } from "@/components/reports/activity-report-form";
import { updateActivityReportAction } from "@/modules/reports/activity-actions";
import { getActivityReport } from "@/modules/reports/activity-service";

export default async function EditActivityReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const report = await getActivityReport(id);
  if (!report) notFound();

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Editar relatório</h2>
        <p className="text-sm text-muted-foreground">Atualize conteúdo, dados e anexos.</p>
      </div>
      <ActivityReportForm
        action={updateActivityReportAction.bind(null, report.id)}
        report={{
          title: report.title,
          category: report.category,
          activityDate: report.activityDate,
          description: report.description,
        }}
        submitLabel="Salvar alterações"
        cancelHref={`/reports/records/${report.id}`}
      />
    </div>
  );
}
