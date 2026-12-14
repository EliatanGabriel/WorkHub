"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormError, SelectField, StatusPill, usePlanningAction } from "./planning-ui";
import type { FeatureRecord, ModuleRecord, PlanningPriority, FeatureStatus } from "./types";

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

const PRIORITY_TONE: Record<PlanningPriority, "secondary" | "info" | "warning" | "danger"> = {
  BAIXA: "secondary",
  MEDIA: "info",
  ALTA: "warning",
  CRITICA: "danger",
};

const FEATURE_STATUS_TONE: Record<FeatureStatus, "secondary" | "info" | "success" | "danger"> = {
  NAO_INICIADA: "secondary",
  PLANEJADA: "info",
  EM_DESENVOLVIMENTO: "info",
  CONCLUIDA: "success",
  CANCELADA: "danger",
};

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
      <Card>
        <CardHeader>
          <CardTitle>Módulos</CardTitle>
          <CardDescription>Agrupe funcionalidades relacionadas em módulos.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form action={(fd) => moduleState.run(() => moduleActions.create(fd), "Módulo adicionado")} className="grid gap-3 md:grid-cols-[1fr_1.6fr_auto] md:items-end">
            <input type="hidden" name="projectId" value={projectId} />
            <Field label="Nome do módulo">
              <Input name="name" placeholder="Ex.: Autenticação" required />
            </Field>
            <Field label="Descrição">
              <Input name="description" placeholder="Responsabilidades do módulo" />
            </Field>
            <Button type="submit" size="sm" disabled={moduleState.pending}>
              <Plus className="size-4" /> Adicionar
            </Button>
          </form>
          <FormError message={moduleState.error} />
          {modules.length === 0 ? (
            <p className="text-xs text-muted-foreground">Nenhum módulo cadastrado. Você pode cadastrar funcionalidades sem módulo.</p>
          ) : (
            <div className="space-y-2">
              {modules.map((module) => (
                <form
                  key={module.id}
                  action={(fd) => moduleState.run(() => moduleActions.update(module.id, fd), "Módulo atualizado")}
                  className="grid gap-2 rounded-lg border p-2 md:grid-cols-[1fr_1.6fr_auto_auto] md:items-center"
                >
                  <input type="hidden" name="projectId" value={projectId} />
                  <Input name="name" defaultValue={module.name} aria-label={`Nome ${module.name}`} />
                  <Input name="description" defaultValue={module.description ?? ""} placeholder="Descrição" aria-label={`Descrição ${module.name}`} />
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
                </form>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Funcionalidades</CardTitle>
          <CardDescription>Planeje o que o projeto deve entregar e acompanhe prioridade e status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form action={(fd) => featureState.run(() => featureActions.create(fd), "Funcionalidade adicionada")} className="grid gap-3 rounded-lg border bg-muted/20 p-3 md:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="projectId" value={projectId} />
            <Field label="Nome">
              <Input name="name" placeholder="Ex.: Login com e-mail" required />
            </Field>
            <SelectField label="Módulo" name="moduleId" options={moduleOptions} defaultValue="" />
            <SelectField label="Prioridade" name="priority" options={PRIORITY_OPTIONS} defaultValue="MEDIA" />
            <SelectField label="Status" name="status" options={FEATURE_STATUS_OPTIONS} defaultValue="PLANEJADA" />
            <Field label="Descrição" className="lg:col-span-2">
              <Textarea name="description" rows={2} placeholder="O que a funcionalidade faz?" />
            </Field>
            <Field label="Objetivo" className="lg:col-span-2">
              <Textarea name="objective" rows={2} placeholder="Qual problema ela resolve?" />
            </Field>
            <Field label="Requisitos necessários" className="lg:col-span-2">
              <Textarea name="requirements" rows={2} placeholder="Pré-requisitos, integrações, regras..." />
            </Field>
            <Field label="Observações técnicas" className="lg:col-span-2">
              <Textarea name="technicalNotes" rows={2} placeholder="Notas de implementação" />
            </Field>
            <div className="flex items-end lg:col-span-4">
              <Button type="submit" size="sm" disabled={featureState.pending}>
                <Plus className="size-4" /> Adicionar funcionalidade
              </Button>
            </div>
          </form>

          <FormError message={featureState.error} />

          {features.length === 0 ? (
            <EmptyState icon="inbox" title="Nenhuma funcionalidade planejada" description="Adicione funcionalidades e vincule-as aos módulos do projeto." />
          ) : (
            <div className="space-y-3">
              {modules.map((module) => {
                const grouped = features.filter((feature) => feature.moduleId === module.id);
                if (grouped.length === 0) return null;
                return (
                  <section key={module.id} className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{module.name}</h3>
                    {grouped.map((feature) => (
                      <FeatureRow key={feature.id} feature={feature} projectId={projectId} moduleOptions={moduleOptions} actions={featureActions} state={featureState} />
                    ))}
                  </section>
                );
              })}
              {features.some((feature) => !feature.moduleId || !modules.some((m) => m.id === feature.moduleId)) ? (
                <section className="space-y-2">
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
  return (
    <form action={(fd) => state.run(() => actions.update(feature.id, fd), "Funcionalidade atualizada")} className="space-y-2 rounded-lg border p-3">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-2 md:grid-cols-[1.4fr_1fr_110px_130px_auto] md:items-center">
        <Input name="name" defaultValue={feature.name} aria-label={`Nome ${feature.name}`} />
        <select name="moduleId" defaultValue={feature.moduleId ?? ""} aria-label={`Módulo ${feature.name}`} className="h-8 w-full rounded-lg border border-input bg-background px-2 text-sm">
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
        <div className="flex items-center gap-1">
          <StatusPill label={feature.priority === "CRITICA" ? "Crítica" : feature.priority === "ALTA" ? "Alta" : feature.priority === "MEDIA" ? "Média" : "Baixa"} tone={PRIORITY_TONE[feature.priority]} />
          <StatusPill label={feature.status === "EM_DESENVOLVIMENTO" ? "Dev" : feature.status === "NAO_INICIADA" ? "Não iniciada" : feature.status === "PLANEJADA" ? "Planejada" : feature.status === "CONCLUIDA" ? "Concluída" : "Cancelada"} tone={FEATURE_STATUS_TONE[feature.status]} />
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
      <div className="grid gap-2 md:grid-cols-2">
        <Input name="description" defaultValue={feature.description ?? ""} placeholder="Descrição" aria-label={`Descrição ${feature.name}`} className="text-xs" />
        <Input name="objective" defaultValue={feature.objective ?? ""} placeholder="Objetivo" aria-label={`Objetivo ${feature.name}`} className="text-xs" />
        <Input name="requirements" defaultValue={feature.requirements ?? ""} placeholder="Requisitos" aria-label={`Requisitos ${feature.name}`} className="text-xs" />
        <Input name="technicalNotes" defaultValue={feature.technicalNotes ?? ""} placeholder="Observações técnicas" aria-label={`Observações ${feature.name}`} className="text-xs" />
      </div>
    </form>
  );
}
