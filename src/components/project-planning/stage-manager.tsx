"use client";

import { Plus, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { dateInputValue, Field, FormError, SelectField, StatusPill, usePlanningAction } from "./planning-ui";
import type { StageRecord, StageStatus } from "./types";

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

const STATUS_TONE: Record<StageStatus, "info" | "success" | "danger" | "secondary"> = {
  PLANEJADA: "info",
  EM_ANDAMENTO: "info",
  CONCLUIDA: "success",
  CANCELADA: "danger",
};

type Actions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
  seed: (formData: FormData) => Promise<void>;
};

export function StageManager({ projectId, stages, actions }: { projectId: string; stages: StageRecord[]; actions: Actions }) {
  const { pending, error, run } = usePlanningAction();

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>Cronograma de execução</CardTitle>
            <CardDescription>Divida o projeto em etapas com prazos, status e prioridade.</CardDescription>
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
      <CardContent className="space-y-5">
        <form action={(fd) => run(() => actions.create(fd), "Etapa adicionada")} className="grid gap-3 rounded-lg border bg-muted/20 p-3 md:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="projectId" value={projectId} />
          <Field label="Nome da etapa">
            <Input name="name" placeholder="Ex.: Levantamento de requisitos" required />
          </Field>
          <Field label="Descrição">
            <Input name="description" placeholder="O que será feito?" />
          </Field>
          <Field label="Início previsto">
            <Input name="startDate" type="date" />
          </Field>
          <Field label="Conclusão prevista">
            <Input name="endDate" type="date" />
          </Field>
          <SelectField label="Prioridade" name="priority" options={PRIORITY_OPTIONS} defaultValue="MEDIA" />
          <SelectField label="Status" name="status" options={STATUS_OPTIONS} defaultValue="PLANEJADA" />
          <Field label="Observações" className="lg:col-span-2">
            <Input name="notes" placeholder="Notas sobre a etapa" />
          </Field>
          <div className="flex items-end lg:col-span-4">
            <Button type="submit" size="sm" disabled={pending}>
              <Plus className="size-4" /> Adicionar etapa
            </Button>
          </div>
        </form>
        <FormError message={error} />
        {stages.length === 0 ? (
          <EmptyState icon="calendar" title="Nenhuma etapa planejada" description="Crie etapas para organizar a execução do projeto." />
        ) : (
          <div className="space-y-2">
            {stages.map((stage, index) => (
              <form
                key={stage.id}
                action={(fd) => run(() => actions.update(stage.id, fd), "Etapa atualizada")}
                className="space-y-2 rounded-lg border p-3"
              >
                <input type="hidden" name="projectId" value={projectId} />
                <div className="grid gap-2 md:grid-cols-[2rem_1.4fr_1fr_120px_130px_auto] md:items-center">
                  <span className="flex size-7 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground">{index + 1}</span>
                  <Input name="name" defaultValue={stage.name} aria-label={`Nome da etapa ${stage.name}`} />
                  <Input name="description" defaultValue={stage.description ?? ""} placeholder="Descrição" aria-label={`Descrição da etapa ${stage.name}`} />
                  <select name="priority" defaultValue={stage.priority} aria-label={`Prioridade da etapa ${stage.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
                    {PRIORITY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                  <select name="status" defaultValue={stage.status} aria-label={`Status da etapa ${stage.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
                    {STATUS_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                  <div className="flex items-center gap-1">
                    <StatusPill label={stage.status === "EM_ANDAMENTO" ? "Em andamento" : stage.status === "CONCLUIDA" ? "Concluída" : stage.status === "CANCELADA" ? "Cancelada" : "Planejada"} tone={STATUS_TONE[stage.status]} />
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
                <div className="grid gap-2 md:grid-cols-[1fr_1fr_2fr]">
                  <Input name="startDate" type="date" defaultValue={dateInputValue(stage.startDate)} aria-label={`Início da etapa ${stage.name}`} className="text-xs" />
                  <Input name="endDate" type="date" defaultValue={dateInputValue(stage.endDate)} aria-label={`Fim da etapa ${stage.name}`} className="text-xs" />
                  <Input name="notes" defaultValue={stage.notes ?? ""} placeholder="Observações" aria-label={`Observações da etapa ${stage.name}`} className="text-xs" />
                </div>
              </form>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
