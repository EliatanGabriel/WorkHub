"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormError, OptionalDetails, SegmentedField, SelectField, usePlanningAction } from "./planning-ui";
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
}: {
  projectId: string;
  modules: ModuleRecord[];
  features: FeatureRecord[];
  moduleActions: ModuleActions;
  featureActions: FeatureActions;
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
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={moduleState.pending}
                        aria-label={`Excluir módulo ${module.name}`}
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          if (window.confirm(`Excluir o módulo "${module.name}"? As funcionalidades ficarão sem módulo.`)) {
                            moduleState.run(() => moduleActions.remove(module.id, projectId), "Módulo excluído");
                          }
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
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
                      <FeatureRow key={feature.id} feature={feature} projectId={projectId} moduleOptions={moduleOptions} actions={featureActions} state={featureState} />
                    ))}
                  </section>
                );
              })}
              {features.some((feature) => !feature.moduleId || !modules.some((m) => m.id === feature.moduleId)) ? (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sem módulo</h3>
                  {features.filter((feature) => !feature.moduleId || !modules.some((m) => m.id === feature.moduleId)).map((feature) => (
                    <FeatureRow key={feature.id} feature={feature} projectId={projectId} moduleOptions={moduleOptions} actions={featureActions} state={featureState} />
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
  state,
}: {
  feature: FeatureRecord;
  projectId: string;
  moduleOptions: Array<{ value: string; label: string }>;
  actions: FeatureActions;
  state: ReturnType<typeof usePlanningAction>;
}) {
  const hasDetails = Boolean(feature.description || feature.objective || feature.requirements || feature.technicalNotes);
  return (
    <form action={(fd) => state.run(() => actions.update(feature.id, fd), "Funcionalidade atualizada")} className="space-y-2 rounded-xl border p-3">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="flex flex-wrap items-center gap-2">
        <Input name="name" defaultValue={feature.name} aria-label={`Nome ${feature.name}`} className="min-w-44 flex-1" />
        <select name="moduleId" defaultValue={feature.moduleId ?? ""} aria-label={`Módulo ${feature.name}`} className="h-8 w-40 max-w-full rounded-lg border border-input bg-background px-2 text-xs">
          {moduleOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <select name="priority" defaultValue={feature.priority} aria-label={`Prioridade ${feature.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
          {PRIORITY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <select name="status" defaultValue={feature.status} aria-label={`Status ${feature.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
          {FEATURE_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <div className="ml-auto flex items-center gap-1">
          <Button type="submit" size="sm" variant="secondary" disabled={state.pending}>Salvar</Button>
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            disabled={state.pending}
            aria-label={`Excluir funcionalidade ${feature.name}`}
            className="text-muted-foreground hover:text-destructive"
            onClick={() => {
              if (window.confirm(`Excluir a funcionalidade "${feature.name}"?`)) {
                state.run(() => actions.remove(feature.id, projectId), "Funcionalidade excluída");
              }
            }}
          >
            <Trash2 className="size-4" />
          </Button>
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
      </OptionalDetails>
    </form>
  );
}
