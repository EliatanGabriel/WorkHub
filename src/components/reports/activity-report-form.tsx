import Link from "next/link";
import { activityReportCategoryValues, type ActivityReportCategory } from "@/lib/db/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

type ActivityReportFormValues = {
  title: string;
  category: ActivityReportCategory;
  activityDate: string;
  description: string;
};

export function ActivityReportForm({
  action,
  report,
  submitLabel,
  cancelHref = "/reports/records",
}: {
  action: (formData: FormData) => void | Promise<void>;
  report?: Partial<ActivityReportFormValues>;
  submitLabel: string;
  cancelHref?: string;
}) {
  return (
    <form action={action} className="space-y-5 rounded-xl border bg-card p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="activity-report-title" className="text-sm font-medium">Título</label>
          <Input
            id="activity-report-title"
            name="title"
            required
            maxLength={200}
            defaultValue={report?.title ?? ""}
            placeholder="Ex.: Reunião com a equipe"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="activity-report-category" className="text-sm font-medium">Categoria</label>
          <select
            id="activity-report-category"
            name="category"
            defaultValue={report?.category ?? "Outros"}
            className="h-9 w-full rounded-md border bg-background px-3 text-sm"
          >
            {activityReportCategoryValues.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="activity-report-date" className="text-sm font-medium">Data</label>
          <Input id="activity-report-date" name="activityDate" type="date" required defaultValue={report?.activityDate ?? ""} />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="activity-report-description" className="text-sm font-medium">Descrição</label>
        <Textarea
          id="activity-report-description"
          name="description"
          rows={12}
          maxLength={50_000}
          defaultValue={report?.description ?? ""}
          placeholder="Registre o conteúdo completo do relatório..."
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="activity-report-attachments" className="text-sm font-medium">Anexos</label>
        <Input id="activity-report-attachments" name="attachments" type="file" multiple />
        <p className="text-xs text-muted-foreground">
          Imagens, PDF, Word, Excel, texto, CSV, JSON, ZIP e YAML; até 10 MB por arquivo. Anexos também podem ser adicionados nos detalhes.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit">{submitLabel}</Button>
        <Button type="button" variant="outline" render={<Link href={cancelHref} />}>Cancelar</Button>
      </div>
    </form>
  );
}
