"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormError, OptionalDetails, SegmentedField, SelectField, usePlanningAction } from "./planning-ui";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete";
import { FormSelect } from "@/components/shared/form-select";
import type { FeatureRecord, ModuleRecord } from "./types";

const PRIORITY_OPTIONS = [
  { value: "BAIXA", label: "Baixa" },
  { value: "MEDIA", label: "Média" },
  { value: "ALTA", label: "Alta" },
  { value: "CRITICA", label: "Crítica" },
] as const;

const FEATURE_STATUS_OPTIONS = [
  { value: "NAO_INICIADA", label: "Não iniciada" },
  { value: "PLANEJADA", label: "Planejada" },
  { value: "EM_DESENVOLVIMENTO", label: "Em desenvolvimento" },
  { value: "CONCLUIDA", label: "Concluída" },
  { value: "CANCELADA", label: "Cancelada" },
] as const;

type ModuleActions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
};

type FeatureActions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
};

export function FeatureManager({
  projectId,
  modules,
  features,
  moduleActions,
  featureActions,
  convertActions,
}: {
  projectId: string;
  modules: ModuleRecord[];
  features: FeatureRecord[];
  moduleActions: ModuleActions;
  featureActions: FeatureActions;
  convertActions?: { toTask: (featureId: string) => Promise<void>; toDemand: (featureId: string) => Promise<void> };
}) {
  const moduleState = usePlanningAction();
  const featureState = usePlanningAction();

  const moduleOptions = [
    { value: "", label: "Sem módulo" },
    ...modules.map((module) => ({ value: module.id, label: module.name })),
  ];

  return (
    <div className="space-y-5">
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle>Módulos</CardTitle>
          <CardDescription>Agrupe funcionalidades — só o nome já basta.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={(fd) => moduleState.run(() => moduleActions.create(fd), "Módulo adicionado")} className="space-y-3 rounded-2xl border bg-muted/30 p-3">
            <input type="hidden" name="projectId" value={projectId} />
            <div className="grid items-end gap-3 md:grid-cols-[1fr_auto]">
              <Field label="Nome do módulo">
                <Input name="name" placeholder="Ex.: Autenticação, Relatórios…" required />
              </Field>
              <Button type="submit" size="sm" disabled={moduleState.pending}>
                <Plus className="size-4" /> Adicionar módulo
              </Button>
            </div>
            <OptionalDetails label="Descrição do módulo (opcional)">
              <Input name="description" placeholder="Responsabilidades do módulo, em uma frase" />
            </OptionalDetails>
          </form>
          <FormError message={moduleState.error} />
          {modules.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum módulo ainda — você pode adicionar funcionalidades sem módulo.</p>
          ) : (
            <div className="space-y-2.5">
              {modules.map((module) => (
                <form
                  key={module.id}
                  action={(fd) => moduleState.run(() => moduleActions.update(module.id, fd), "Módulo atualizado")}
                  className="space-y-2 rounded-xl border p-3"
                >
                  <input type="hidden" name="projectId" value={projectId} />
                  <div className="flex flex-wrap items-center gap-2">
                    <Input name="name" defaultValue={module.name} aria-label={`Nome ${module.name}`} className="min-w-40 flex-1" />
                    <span className="text-[11px] text-muted-foreground">
                      {features.filter((feature) => feature.moduleId === module.id).length} funcionalidade(s)
                    </span>
                    <div className="ml-auto flex items-center gap-1">
                      <Button type="submit" size="sm" variant="secondary" disabled={moduleState.pending}>Salvar</Button>
                      <ConfirmDeleteButton
                        title="Excluir módulo?"
                        itemLabel={module.name}
                        description="As funcionalidades ficarão sem módulo."
                        ariaLabel={`Excluir módulo ${module.name}`}
                        disabled={moduleState.pending}
                        onConfirm={() => moduleState.run(() => moduleActions.remove(module.id, projectId), "Módulo excluído")}
                      />
                    </div>
                  </div>
                  <OptionalDetails label={module.description ? "Descrição do módulo" : "Adicionar descrição (opcional)"} defaultOpen={Boolean(module.description)}>
                    <Input name="description" defaultValue={module.description ?? ""} placeholder="Responsabilidades do módulo" aria-label={`Descrição ${module.name}`} className="h-8 text-xs" />
                  </OptionalDetails>
                </form>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/60">
        <CardHeader>
          <CardTitle>Funcionalidades</CardTitle>
          <CardDescription>Digite o nome e pronto. Detalhes só se fizerem diferença.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={(fd) => featureState.run(() => featureActions.create(fd), "Funcionalidade adicionada")} className="space-y-3 rounded-2xl border bg-muted/30 p-3">
            <input type="hidden" name="projectId" value={projectId} />
            <div className="grid items-end gap-3 lg:grid-cols-[1.7fr_1fr_auto_auto]">
              <Field label="O que precisa ser feito?">
                <Input name="name" placeholder="Ex.: Login com e-mail" required />
              </Field>
              <SelectField label="Módulo" name="moduleId" options={moduleOptions} defaultValue="" />
              <SegmentedField label="Prioridade" name="priority" options={PRIORITY_OPTIONS} defaultValue="MEDIA" />
              <Button type="submit" size="sm" disabled={featureState.pending}>
                <Plus className="size-4" /> Adicionar funcionalidade
              </Button>
            </div>
            <OptionalDetails label="Descrição, objetivo e requisitos (opcional)">
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Descrição" optional>
                  <Textarea name="description" rows={2} placeholder="O que ela faz, em uma frase?" />
                </Field>
                <Field label="Objetivo" optional>
                  <Textarea name="objective" rows={2} placeholder="Qual problema resolve?" />
                </Field>
                <Field label="Requisitos" optional>
                  <Textarea name="requirements" rows={2} placeholder="Pré-requisitos e regras" />
                </Field>
                <Field label="Observações técnicas" optional>
                  <Textarea name="technicalNotes" rows={2} placeholder="Notas de implementação" />
                </Field>
              </div>
              <SelectField label="Status" name="status" options={FEATURE_STATUS_OPTIONS} defaultValue="PLANEJADA" optional className="max-w-xs" />
            </OptionalDetails>
          </form>

          <FormError message={featureState.error} />

          {features.length === 0 ? (
            <EmptyState icon="inbox" title="Nada por aqui ainda" description="Adicione a primeira funcionalidade só com o nome — você pode detalhar depois." />
          ) : (
            <div className="space-y-4">
              {modules.map((module) => {
                const grouped = features.filter((feature) => feature.moduleId === module.id);
                if (grouped.length === 0) return null;
                return (
                  <section key={module.id} className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{module.name}</h3>
                    {grouped.map((feature) => (
                      <FeatureRow key={feature.id} feature={feature} projectId={projectId} moduleOptions={moduleOptions} actions={featureActions} convertActions={convertActions} state={featureState} />
                    ))}
                  </section>
                );
              })}
              {features.some((feature) => !feature.moduleId || !modules.some((m) => m.id === feature.moduleId)) ? (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sem módulo</h3>
                  {features.filter((feature) => !feature.moduleId || !modules.some((m) => m.id === feature.moduleId)).map((feature) => (
                    <FeatureRow key={feature.id} feature={feature} projectId={projectId} moduleOptions={moduleOptions} actions={featureActions} convertActions={convertActions} state={featureState} />
                  ))}
                </section>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function FeatureRow({
  feature,
  projectId,
  moduleOptions,
  actions,
  convertActions,
  state,
}: {
  feature: FeatureRecord;
  projectId: string;
  moduleOptions: Array<{ value: string; label: string }>;
  actions: FeatureActions;
  convertActions?: { toTask: (featureId: string) => Promise<void>; toDemand: (featureId: string) => Promise<void> };
  state: ReturnType<typeof usePlanningAction>;
}) {
  const hasDetails = Boolean(feature.description || feature.objective || feature.requirements || feature.technicalNotes);
  return (
    <form action={(fd) => state.run(() => actions.update(feature.id, fd), "Funcionalidade atualizada")} className="space-y-2 rounded-xl border p-3">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="flex flex-wrap items-center gap-2">
        <Input name="name" defaultValue={feature.name} aria-label={`Nome ${feature.name}`} className="min-w-44 flex-1" />
        <FormSelect name="moduleId" options={moduleOptions} defaultValue={feature.moduleId ?? ""} ariaLabel={`Módulo ${feature.name}`} triggerClassName="h-8 w-40 text-xs" />
        <FormSelect name="priority" options={PRIORITY_OPTIONS} defaultValue={feature.priority} ariaLabel={`Prioridade ${feature.name}`} triggerClassName="h-8 w-32 text-xs" />
        <FormSelect name="status" options={FEATURE_STATUS_OPTIONS} defaultValue={feature.status} ariaLabel={`Status ${feature.name}`} triggerClassName="h-8 w-44 text-xs" />
        <div className="ml-auto flex items-center gap-1">
          <Button type="submit" size="sm" variant="secondary" disabled={state.pending}>Salvar</Button>
          <ConfirmDeleteButton
            title="Excluir funcionalidade?"
            itemLabel={feature.name}
            ariaLabel={`Excluir funcionalidade ${feature.name}`}
            disabled={state.pending}
            onConfirm={() => state.run(() => actions.remove(feature.id, projectId), "Funcionalidade excluída")}
          />
        </div>
      </div>
      <OptionalDetails label={hasDetails ? "Descrição, objetivo e requisitos" : "Adicionar descrição ou requisitos (opcional)"} defaultOpen={hasDetails}>
        <div className="grid gap-3 md:grid-cols-2">
          <Field label="Descrição" optional>
            <Textarea name="description" defaultValue={feature.description ?? ""} rows={2} placeholder="O que ela faz?" aria-label={`Descrição ${feature.name}`} />
          </Field>
          <Field label="Objetivo" optional>
            <Textarea name="objective" defaultValue={feature.objective ?? ""} rows={2} placeholder="Qual problema resolve?" aria-label={`Objetivo ${feature.name}`} />
          </Field>
          <Field label="Requisitos" optional>
            <Textarea name="requirements" defaultValue={feature.requirements ?? ""} rows={2} placeholder="Pré-requisitos e regras" aria-label={`Requisitos ${feature.name}`} />
          </Field>
          <Field label="Observações técnicas" optional>
            <Textarea name="technicalNotes" defaultValue={feature.technicalNotes ?? ""} rows={2} placeholder="Notas de implementação" aria-label={`Observações ${feature.name}`} />
          </Field>
        </div>
        {convertActions ? (
          <div className="flex flex-wrap items-center gap-2 border-t pt-2">
            <span className="text-[11px] text-muted-foreground">Converter (idempotente, preserva a origem):</span>
            <Button type="button" size="sm" variant="outline" disabled={state.pending} onClick={() => state.run(() => convertActions.toTask(feature.id), "Funcionalidade convertida em tarefa")}>Converter em tarefa</Button>
            <Button type="button" size="sm" variant="outline" disabled={state.pending} onClick={() => state.run(() => convertActions.toDemand(feature.id), "Funcionalidade convertida em demanda")}>Converter em demanda</Button>
          </div>
        ) : null}
      </OptionalDetails>
    </form>
  );
}
