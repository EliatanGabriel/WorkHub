import { toDateKey } from "@/lib/dates";
import { ActivityReportForm } from "@/components/reports/activity-report-form";
import { createActivityReportAction } from "@/modules/reports/activity-actions";

export default function NewActivityReportPage() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Novo relatório</h2>
        <p className="text-sm text-muted-foreground">Registre uma atividade e anexe arquivos quando necessário.</p>
      </div>
      <ActivityReportForm
        action={createActivityReportAction}
        report={{ activityDate: toDateKey(new Date()), category: "Outros" }}
        submitLabel="Salvar relatório"
      />
    </div>
  );
}
