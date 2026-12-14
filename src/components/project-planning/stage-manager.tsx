"use client";

import { Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { dateInputValue, Field, FormError, OptionalDetails, SegmentedField, SelectField, usePlanningAction } from "./planning-ui";
import type { StageRecord } from "./types";

const PRIORITY_OPTIONS = [
  { value: "BAIXA", label: "Baixa" },
  { value: "MEDIA", label: "Média" },
  { value: "ALTA", label: "Alta" },
  { value: "CRITICA", label: "Crítica" },
] as const;

const STATUS_OPTIONS = [
  { value: "PLANEJADA", label: "Planejada" },
  { value: "EM_ANDAMENTO", label: "Em andamento" },
  { value: "CONCLUIDA", label: "Concluída" },
  { value: "CANCELADA", label: "Cancelada" },
] as const;

type Actions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
  seed: (formData: FormData) => Promise<void>;
};

export function StageManager({ projectId, stages, actions }: { projectId: string; stages: StageRecord[]; actions: Actions }) {
  const { pending, error, run } = usePlanningAction();

  return (
    <Card className="border-border/60">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Cronograma</CardTitle>
            <CardDescription>Só o nome da etapa já funciona. Datas e detalhes são opcionais.</CardDescription>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Adicionar as 10 etapas sugeridas ao cronograma? Etapas com o mesmo nome serão ignoradas.")) return;
              const formData = new FormData();
              formData.set("projectId", projectId);
              run(() => actions.seed(formData), "Etapas sugeridas aplicadas");
            }}
          >
            <Sparkles className="size-4" /> Carregar 10 etapas sugeridas
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={(fd) => run(() => actions.create(fd), "Etapa adicionada")} className="space-y-3 rounded-2xl border bg-muted/30 p-3">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid items-end gap-3 lg:grid-cols-[1.8fr_auto_auto]">
            <Field label="Nome da etapa">
              <Input name="name" placeholder="Ex.: Levantamento de requisitos" required />
            </Field>
            <SegmentedField label="Prioridade" name="priority" options={PRIORITY_OPTIONS} defaultValue="MEDIA" />
            <Button type="submit" size="sm" disabled={pending}>
              <Plus className="size-4" /> Adicionar etapa
            </Button>
          </div>
          <OptionalDetails label="Descrição, datas e observações (opcional)">
            <div className="grid gap-3 md:grid-cols-4">
              <Field label="Descrição" optional>
                <Input name="description" placeholder="O que será feito?" />
              </Field>
              <Field label="Início previsto" optional>
                <Input name="startDate" type="date" />
              </Field>
              <Field label="Conclusão prevista" optional>
                <Input name="endDate" type="date" />
              </Field>
              <SelectField label="Status" name="status" options={STATUS_OPTIONS} defaultValue="PLANEJADA" optional />
            </div>
            <Field label="Observações" optional>
              <Input name="notes" placeholder="Notas sobre a etapa" />
            </Field>
          </OptionalDetails>
        </form>
        <FormError message={error} />
        {stages.length === 0 ? (
          <EmptyState icon="calendar" title="Nenhuma etapa ainda" description="Adicione uma etapa pelo nome ou carregue as 10 etapas sugeridas." />
        ) : (
          <div className="space-y-2.5">
            {stages.map((stage, index) => {
              const hasDetails = Boolean(stage.description || stage.notes || stage.startDate || stage.endDate);
              return (
                <form
                  key={stage.id}
                  action={(fd) => run(() => actions.update(stage.id, fd), "Etapa atualizada")}
                  className="space-y-2 rounded-xl border p-3"
                >
                  <input type="hidden" name="projectId" value={projectId} />
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">{index + 1}</span>
                    <Input name="name" defaultValue={stage.name} aria-label={`Nome da etapa ${stage.name}`} className="min-w-44 flex-1" />
                    <select name="priority" defaultValue={stage.priority} aria-label={`Prioridade da etapa ${stage.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
                      {PRIORITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <select name="status" defaultValue={stage.status} aria-label={`Status da etapa ${stage.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
                      {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </select>
                    <div className="ml-auto flex items-center gap-1">
                      <Button type="submit" size="sm" variant="secondary" disabled={pending}>Salvar</Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={pending}
                        aria-label={`Excluir etapa ${stage.name}`}
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          if (window.confirm(`Excluir a etapa "${stage.name}"?`)) {
                            run(() => actions.remove(stage.id, projectId), "Etapa excluída");
                          }
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <OptionalDetails label={hasDetails ? "Descrição, datas e observações" : "Adicionar descrição ou datas (opcional)"} defaultOpen={hasDetails}>
                    <div className="grid gap-3 md:grid-cols-4">
                      <Field label="Descrição" optional>
                        <Input name="description" defaultValue={stage.description ?? ""} placeholder="O que será feito?" aria-label={`Descrição da etapa ${stage.name}`} className="h-8 text-xs" />
                      </Field>
                      <Field label="Início" optional>
                        <Input name="startDate" type="date" defaultValue={dateInputValue(stage.startDate)} aria-label={`Início da etapa ${stage.name}`} className="h-8 text-xs" />
                      </Field>
                      <Field label="Conclusão" optional>
                        <Input name="endDate" type="date" defaultValue={dateInputValue(stage.endDate)} aria-label={`Fim da etapa ${stage.name}`} className="h-8 text-xs" />
                      </Field>
                      <Field label="Observações" optional>
                        <Input name="notes" defaultValue={stage.notes ?? ""} placeholder="Observações" aria-label={`Observações da etapa ${stage.name}`} className="h-8 text-xs" />
                      </Field>
                    </div>
                  </OptionalDetails>
                </form>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
