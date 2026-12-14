"use client";

import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  FileCode2,
  GitBranch,
  Layers3,
  LayoutDashboard,
  ListChecks,
  Scale,
  ServerCog,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormError, FormAction, LongField, ProgressBar, SelectField, StatusPill, usePlanningAction } from "./planning-ui";
import { ArchitectureForm, DataModelForm, StrategyForm } from "./record-forms";
import { TechnologyManager } from "./technology-manager";
import { FeatureManager } from "./feature-manager";
import { StageManager } from "./stage-manager";
import { DocumentManager } from "./document-manager";
import { AdrManager } from "./adr-manager";
import type { ProjectPlanningBundle } from "./types";

type SimpleAction = (formData: FormData) => Promise<void>;
type CrudActions = {
  create: SimpleAction;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
};

type Actions = {
  updateGeneralInfo: SimpleAction;
  saveStrategy: SimpleAction;
  saveArchitecture: SimpleAction;
  saveDataModel: SimpleAction;
  technology: CrudActions;
  module: CrudActions;
  feature: CrudActions;
  stage: CrudActions & { seed: SimpleAction };
  document: CrudActions;
  adr: CrudActions;
};

const TABS = [
  { value: "overview", label: "Visão geral", icon: LayoutDashboard },
  { value: "strategy", label: "Estratégia", icon: Scale },
  { value: "architecture", label: "Arquitetura", icon: ServerCog },
  { value: "technologies", label: "Tecnologias", icon: Wrench },
  { value: "features", label: "Funcionalidades", icon: ListChecks },
  { value: "data", label: "Banco de dados", icon: FileCode2 },
  { value: "schedule", label: "Cronograma", icon: Layers3 },
  { value: "documents", label: "Documentação", icon: BookOpen },
  { value: "adr", label: "Decisões (ADR)", icon: GitBranch },
];

export function ProjectPlanningWorkspace({ bundle, actions }: { bundle: ProjectPlanningBundle; actions: Actions }) {
  const { overview, strategy, architecture, dataModel, technologies, modules, features, stages, documents, adrs } = bundle;
  const projectId = overview.project.id;

  return (
    <div className="space-y-5">
      <Card className="border-border/60">
        <CardContent className="flex flex-col gap-4 p-4 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-semibold">{overview.project.name}</h2>
              <StatusPill label={statusLabel(overview.project.status)} />
            </div>
            <p className="text-xs text-muted-foreground">
              {overview.project.category || "Sem categoria"} · Atualizado em {formatDate(overview.project.updatedAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" render={<Link href={`/projects/${projectId}`} />}>Ver projeto</Button>
            <Button size="sm" variant="outline" render={<Link href="/projects/planning" />}>Todos os projetos</Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="overview" className="gap-4">
        <div className="overflow-x-auto pb-1">
          <TabsList variant="line" className="w-max min-w-full justify-start">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger key={tab.value} value={tab.value} className="px-2 text-xs">
                  <Icon className="size-3.5" />
                  {tab.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard label="Progresso do planejamento" value={`${overview.progress}%`} icon={CheckCircle2} />
            <SummaryCard label="Tecnologias selecionadas" value={String(overview.counts.technologies)} icon={Wrench} />
            <SummaryCard label="Funcionalidades" value={String(overview.counts.features)} icon={ListChecks} />
            <SummaryCard label="Etapas do cronograma" value={String(overview.counts.stages)} icon={Layers3} />
            <SummaryCard label="Documentos" value={String(overview.counts.documents)} icon={BookOpen} />
            <SummaryCard label="Decisões técnicas" value={String(overview.counts.adrs)} icon={GitBranch} />
            <SummaryCard label="Módulos" value={String(overview.counts.modules)} icon={Layers3} />
            <SummaryCard label="Código/arquitetura" value={architecture ? "Definida" : "Pendente"} icon={FileCode2} />
          </div>

          <Card>
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Planejamento concluído</span>
                <span className="font-medium">{overview.progress}%</span>
              </div>
              <ProgressBar value={overview.progress} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Tecnologias selecionadas</CardTitle>
              <CardDescription>Visão rápida do stack previsto para o projeto.</CardDescription>
            </CardHeader>
            <CardContent>
              {technologies.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhuma tecnologia selecionada até o momento.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {technologies.slice(0, 12).map((technology) => (
                    <StatusPill
                      key={technology.id}
                      label={`${technology.name}${technology.category ? ` · ${technology.category}` : ""}`}
                      tone={
                        technology.status === "CONFIGURED"
                          ? "success"
                          : technology.status === "DISCARDED"
                            ? "danger"
                            : "info"
                      }
                    />
                  ))}
                  {technologies.length > 12 ? (
                    <span className="text-[11px] text-muted-foreground">+{technologies.length - 12} outras</span>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Informações gerais</CardTitle>
                <CardDescription>Atualize o contexto inicial do projeto.</CardDescription>
              </CardHeader>
              <CardContent>
                <GeneralInfoForm projectId={projectId} overview={overview} saveAction={actions.updateGeneralInfo} />
              </CardContent>
            </Card>
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle>Resumo</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>{overview.project.description || "Sem descrição registrada."}</p>
                  <div className="border-t pt-2">
                    <p><span className="font-medium text-foreground">Tipo:</span> {overview.project.projectType || "Não informado"}</p>
                    <p><span className="font-medium text-foreground">Modelo de negócio:</span> {overview.project.businessModel || "Não informado"}</p>
                    <p><span className="font-medium text-foreground">Criado em:</span> {formatDate(overview.project.createdAt)}</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle>Últimas atualizações</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <p>Projeto · {formatDate(overview.project.updatedAt)}</p>
                  {documents[0] ? <p>Documento: {documents[0].title} · {formatDate(documents[0].updatedAt)}</p> : null}
                  {adrs[0] ? <p>ADR: {adrs[0].title} · {formatDate(adrs[0].decisionDate ?? overview.project.updatedAt)}</p> : null}
                  {!documents.length && !adrs.length ? <p>Nenhuma atualização adicional registrada.</p> : null}
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="strategy">
          <StrategyForm projectId={projectId} record={strategy} saveAction={actions.saveStrategy} />
        </TabsContent>

        <TabsContent value="architecture">
          <ArchitectureForm projectId={projectId} record={architecture} saveAction={actions.saveArchitecture} />
        </TabsContent>

        <TabsContent value="technologies">
          <TechnologyManager projectId={projectId} technologies={technologies} actions={actions.technology} />
        </TabsContent>

        <TabsContent value="features">
          <FeatureManager
            projectId={projectId}
            modules={modules}
            features={features}
            moduleActions={actions.module}
            featureActions={actions.feature}
          />
        </TabsContent>

        <TabsContent value="data">
          <DataModelForm projectId={projectId} record={dataModel} saveAction={actions.saveDataModel} />
        </TabsContent>

        <TabsContent value="schedule">
          <StageManager projectId={projectId} stages={stages} actions={actions.stage} />
        </TabsContent>

        <TabsContent value="documents">
          <DocumentManager projectId={projectId} documents={documents} actions={actions.document} />
        </TabsContent>

        <TabsContent value="adr">
          <AdrManager projectId={projectId} adrs={adrs} actions={actions.adr} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function GeneralInfoForm({
  projectId,
  overview,
  saveAction,
}: {
  projectId: string;
  overview: ProjectPlanningBundle["overview"];
  saveAction: SimpleAction;
}) {
  const { pending, error, run } = usePlanningAction();
  const project = overview.project;
  return (
    <form action={(fd) => run(() => saveAction(fd), "Informações gerais salvas")} className="space-y-4">
      <input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-4 md:grid-cols-2">
        <LongField label="Problema que pretende resolver" name="problem" defaultValue={project.problem} rows={3} />
        <LongField label="Objetivo principal" name="mainObjective" defaultValue={project.mainObjective} rows={3} />
      </div>
      <LongField label="Público-alvo" name="targetAudience" defaultValue={project.targetAudience} rows={2} />
      <div className="grid gap-4 md:grid-cols-2">
        <SelectField
          label="Tipo de projeto"
          name="projectType"
          defaultValue={project.projectType ?? ""}
          options={[
            { value: "", label: "Não informado" },
            { value: "Sistema web", label: "Sistema web" },
            { value: "Aplicativo mobile", label: "Aplicativo mobile" },
            { value: "Plataforma SaaS", label: "Plataforma SaaS" },
            { value: "Site institucional", label: "Site institucional" },
            { value: "Site comercial", label: "Site comercial" },
            { value: "E-commerce", label: "E-commerce" },
            { value: "Sistema interno", label: "Sistema interno" },
            { value: "Automação", label: "Automação" },
            { value: "Outro", label: "Outro" },
          ]}
        />
        <LongField label="Modelo de negócio" name="businessModel" defaultValue={project.businessModel} rows={2} />
      </div>
      <FormError message={error} />
      <FormAction pending={pending} label="Salvar informações" />
    </form>
  );
}

function SummaryCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Wrench }) {
  return (
    <Card className="border-border/60">
      <CardContent className="p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-muted-foreground">{label}</span>
          <Icon className="size-3.5 text-primary" />
        </div>
        <p className="mt-2 truncate text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function statusLabel(status: ProjectPlanningBundle["overview"]["project"]["status"]) {
  return (
    {
      not_started: "Em planejamento",
      active: "Em desenvolvimento",
      paused: "Pausado",
      completed: "Concluído",
      archived: "Arquivado",
    } as Record<string, string>
  )[status] ?? status;
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}
