import { deleteRecurrenceAction, saveRecurrenceAction } from "@/modules/recurrence/actions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/shared/form-select";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { formatDate } from "@/lib/dates";
import type { taskRecurrences } from "@/lib/db/schema";

type Rule = typeof taskRecurrences.$inferSelect;
type Occurrence = { generatedTask: { id: string; title: string; status: string }; occurrence: { occurrenceDate: Date } };

export function RecurrencePanel({ taskId, rule, occurrences }: { taskId: string; rule: Rule | null; occurrences: Occurrence[] }) {
  return (
    <Card><CardHeader><CardTitle>Recorrência</CardTitle></CardHeader><CardContent className="space-y-3">
      <form action={saveRecurrenceAction} className="grid gap-2 md:grid-cols-4">
        <input type="hidden" name="taskId" value={taskId} />
        <FormSelect name="frequency" defaultValue={rule?.frequency ?? "DAILY"} ariaLabel="Frequência" triggerClassName="h-9" options={[{ value: "DAILY", label: "Diária" }, { value: "WEEKLY", label: "Semanal" }, { value: "MONTHLY", label: "Mensal" }, { value: "CUSTOM", label: "Personalizada" }]} />
        <Input name="intervalCount" type="number" min={1} max={365} defaultValue={rule?.intervalCount ?? 1} aria-label="Intervalo" />
        <Input name="startDate" type="date" required defaultValue={rule ? new Date(rule.startDate).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)} aria-label="Data inicial" />
        <Input name="endDate" type="date" defaultValue={rule?.endDate ? new Date(rule.endDate).toISOString().slice(0, 10) : ""} aria-label="Data final" />
        <Input name="weekdays" placeholder="Dias da semana (0-6, ex: 1,3,5)" defaultValue={rule?.weekdays?.join(",") ?? ""} className="md:col-span-2" />
        <Input name="monthDay" type="number" min={1} max={31} placeholder="Dia do mês" defaultValue={rule?.monthDay ?? ""} />
        <Input name="customDays" placeholder="Dias custom (1-31, ex: 1,15)" defaultValue={rule?.customDays?.join(",") ?? ""} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" value="true" defaultChecked={rule?.active ?? true} />Ativa</label>
        <div className="flex gap-2 md:col-span-3"><Button type="submit" size="sm">{rule ? "Atualizar" : "Criar"} recorrência</Button>{rule && <ConfirmDeleteForm action={deleteRecurrenceAction.bind(null, taskId)} title="Remover recorrência?" description="A regra de recorrência será removida; tarefas já geradas serão mantidas." confirmLabel="Remover" triggerLabel="Remover" />}</div>
      </form>
      {rule && <p className="text-sm text-muted-foreground">Próxima geração: {formatDate(rule.nextRunDate)} {rule.lastGeneratedDate && `· Última: ${formatDate(rule.lastGeneratedDate)}`}</p>}
      {occurrences.length > 0 && <div className="space-y-1 text-sm"><p className="font-medium">Ocorrências geradas</p>{occurrences.map(({ generatedTask, occurrence }) => <div key={generatedTask.id}><a href={`/tasks/${generatedTask.id}`} className="hover:underline">{generatedTask.title}</a> <span className="text-muted-foreground">· {formatDate(occurrence.occurrenceDate)} · {generatedTask.status}</span></div>)}</div>}
    </CardContent></Card>
  );
}
