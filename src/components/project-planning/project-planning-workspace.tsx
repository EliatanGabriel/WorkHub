"use client";

import Link from "next/link";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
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
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FormError, FormAction, LongField, ProgressBar, SelectField, StatusPill, usePlanningAction } from "./planning-ui";
import { ArchitectureForm, DataModelForm, StrategyForm } from "./record-forms";
import { TechnologyManager } from "./technology-manager";
import { FeatureManager } from "./feature-manager";
import { StageManager } from "./stage-manager";
import { DocumentManager } from "./document-manager";
import { AdrManager } from "./adr-manager";
import type { PlanningStatus, ProjectPlanningBundle } from "./types";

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
  featureConvert: { toTask: (featureId: string) => Promise<void>; toDemand: (featureId: string) => Promise<void> };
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

export function ProjectPlanningWorkspace({ bundle, actions, initialTab }: { bundle: ProjectPlanningBundle; actions: Actions; initialTab?: string }) {
  const { overview, strategy, architecture, dataModel, technologies, modules, features, stages, documents, adrs } = bundle;
  const project = overview.project;
  const projectId = project.id;
  const projectContext = [project.category, project.projectType].filter(Boolean).join(" · ") || "Sem categoria";

  const planningChecklist = [
    {
      label: "Informações gerais",
      done: [project.problem, project.mainObjective, project.targetAudience, project.projectType, project.businessModel].some(Boolean),
    },
    { label: "Estratégia", done: !!strategy },
    { label: "Arquitetura", done: !!architecture },
    { label: "Tecnologias", done: technologies.length > 0 },
    { label: "Funcionalidades", done: features.length > 0 },
    { label: "Modelo de dados", done: !!dataModel },
    { label: "Cronograma", done: stages.length > 0 },
    { label: "Documentação e ADRs", done: documents.length > 0 || adrs.length > 0 },
  ];
  const completedSections = planningChecklist.filter((item) => item.done).length;

  const recentActivities = [
    ...documents.map((document) => ({
      id: `document-${document.id}`,
      label: "Documento atualizado",
      description: document.title,
      date: document.updatedAt,
      icon: BookOpen,
    })),
    ...adrs.map((adr) => ({
      id: `adr-${adr.id}`,
      label: "Decisão técnica registrada",
      description: adr.title,
      date: adr.updatedAt ?? adr.decisionDate,
      icon: GitBranch,
    })),
    ...technologies.map((technology) => ({
      id: `technology-${technology.id}`,
      label: "Tecnologia cadastrada",
      description: technology.name,
      date: technology.createdAt ?? technology.updatedAt,
      icon: Wrench,
    })),
    ...features.map((feature) => ({
      id: `feature-${feature.id}`,
      label: "Funcionalidade planejada",
      description: feature.name,
      date: feature.createdAt ?? feature.updatedAt,
      icon: ListChecks,
    })),
    ...stages.map((stage) => ({
      id: `stage-${stage.id}`,
      label: "Etapa do cronograma",
      description: stage.name,
      date: stage.updatedAt ?? stage.createdAt,
      icon: Layers3,
    })),
  ]
    .filter((activity) => Boolean(activity.date))
    .sort((a, b) => toTime(b.date) - toTime(a.date))
    .slice(0, 5);

  return (
    <div className="space-y-5">
      <Card className="border-border/60">
        <CardContent className="flex flex-col gap-4 p-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-lg font-semibold">{project.name}</h2>
              <StatusPill label={statusLabel(project.status)} tone={statusTone(project.status)} />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="min-w-0 break-words">{projectContext}</span>
              <span aria-hidden="true">·</span>
              <span>Atualizado em {formatDate(project.updatedAt)}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" render={<Link href={`/projects/${projectId}`} />}>Ver projeto</Button>
            <Button size="sm" variant="outline" render={<Link href="/projects/planning" />}>Todos os projetos</Button>
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue={initialTab && TABS.some((tab) => tab.value === initialTab) ? initialTab : "overview"} className="w-full min-w-0 gap-4">
        <div className="w-full min-w-0 overflow-x-auto pb-1">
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

        <TabsContent value="overview" className="w-full min-w-0 space-y-5">
          <section aria-label="Indicadores do planejamento">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-8">
              <SummaryCard label="Progresso do planejamento" value={`${overview.progress}%`} icon={CheckCircle2} />
              <SummaryCard label="Tecnologias selecionadas" value={String(overview.counts.technologies)} icon={Wrench} />
              <SummaryCard label="Funcionalidades" value={String(overview.counts.features)} icon={ListChecks} />
              <SummaryCard label="Etapas do cronograma" value={String(overview.counts.stages)} icon={Layers3} />
              <SummaryCard label="Documentos" value={String(overview.counts.documents)} icon={BookOpen} />
              <SummaryCard label="Decisões técnicas" value={String(overview.counts.adrs)} icon={GitBranch} />
              <SummaryCard label="Módulos" value={String(overview.counts.modules)} icon={Layers3} />
              <SummaryCard label="Código/arquitetura" value={architecture ? "Definida" : "Pendente"} icon={FileCode2} />
            </div>
          </section>

          <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]">
            <div className="min-w-0 space-y-5">
              <Card className="border-border/60">
                <CardHeader className="pb-2">
                  <CardTitle>Progresso do planejamento</CardTitle>
                  <CardDescription>Acompanhe a evolução da estruturação deste projeto.</CardDescription>
                  <CardAction>
                    <span className="text-2xl font-semibold tabular-nums">{overview.progress}%</span>
                  </CardAction>
                </CardHeader>
                <CardContent className="space-y-2">
                  <ProgressBar value={overview.progress} className="h-2" />
                  <p className="text-[11px] text-muted-foreground">
                    {completedSections} de {planningChecklist.length} seções com conteúdo registrado.
                  </p>
                </CardContent>
              </Card>

              <Card className="border-border/60">
                <CardHeader>
                  <CardTitle>Informações gerais do projeto</CardTitle>
                  <CardDescription>Atualize o contexto inicial e os objetivos do projeto.</CardDescription>
                </CardHeader>
                <CardContent>
                  <GeneralInfoForm projectId={projectId} overview={overview} saveAction={actions.updateGeneralInfo} />
                </CardContent>
              </Card>

              <Card className="border-border/60">
                <CardHeader className="pb-3">
                  <CardTitle>Tecnologias selecionadas</CardTitle>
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

              <Card className="border-border/60">
                <CardHeader>
                  <CardTitle>Resumo do planejamento</CardTitle>
                  <CardDescription>Seções já preenchidas e pendências deste projeto.</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {planningChecklist.map((item) => (
                      <div key={item.label} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-xs">
                        {item.done ? (
                          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span className={item.done ? "text-foreground" : "text-muted-foreground"}>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>

            <aside className="min-w-0 space-y-5" aria-label="Complementos do planejamento">
              <Card className="border-border/60">
                <CardHeader>
                  <CardTitle>Resumo do projeto</CardTitle>
                  <CardDescription>Contexto registrado na criação.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <p className="break-words text-muted-foreground">
                    {project.description || "Sem descrição registrada."}
                  </p>
                  <div className="space-y-2 border-t pt-3">
                    <InfoRow label="Status atual">
                      <StatusPill label={statusLabel(project.status)} tone={statusTone(project.status)} />
                    </InfoRow>
                    <InfoRow label="Identificador">{project.identifier || "—"}</InfoRow>
                    <InfoRow label="Categoria">{project.category || "—"}</InfoRow>
                    <InfoRow label="Tipo">{project.projectType || "—"}</InfoRow>
                    <InfoRow label="Criado em">{formatDate(project.createdAt)}</InfoRow>
                  </div>
                </CardContent>
              </Card>

              <Card className="border-border/60">
                <CardHeader>
                  <CardTitle>Informações importantes</CardTitle>
                  <CardDescription>Dados de acompanhamento rápido.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <InfoRow label="Modelo de negócio">{project.businessModel || "—"}</InfoRow>
                  <InfoRow label="Público-alvo">{project.targetAudience || "—"}</InfoRow>
                  <InfoRow label="Objetivo principal">{project.mainObjective || "—"}</InfoRow>
                  <InfoRow label="Observações">{project.notes || "—"}</InfoRow>
                </CardContent>
              </Card>

              <Card className="border-border/60">
                <CardHeader>
                  <CardTitle>Últimas atualizações</CardTitle>
                  <CardDescription>Mudanças mais recentes do planejamento.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <TimelineRow icon={CalendarClock} label="Projeto" description={`Atualizado em ${formatDate(project.updatedAt)}`} />
                  {documents[0] ? (
                    <TimelineRow
                      icon={BookOpen}
                      label="Documento"
                      description={`${documents[0].title} · ${formatDate(documents[0].updatedAt)}`}
                    />
                  ) : null}
                  {adrs[0] ? (
                    <TimelineRow
                      icon={GitBranch}
                      label="ADR"
                      description={`${adrs[0].title} · ${formatDate(adrs[0].updatedAt ?? adrs[0].decisionDate ?? project.updatedAt)}`}
                    />
                  ) : null}
                  {!documents.length && !adrs.length ? (
                    <p className="text-muted-foreground">Nenhuma atualização adicional registrada.</p>
                  ) : null}
                </CardContent>
              </Card>

              <Card className="border-border/60">
                <CardHeader>
                  <CardTitle>Atividades recentes</CardTitle>
                  <CardDescription>Registros criados ou alterados recentemente.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  {recentActivities.length === 0 ? (
                    <p className="text-muted-foreground">Nenhuma atividade registrada até o momento.</p>
                  ) : (
                    recentActivities.map((activity) => (
                      <TimelineRow
                        key={activity.id}
                        icon={activity.icon}
                        label={activity.label}
                        description={`${activity.description} · ${formatDate(activity.date)}`}
                      />
                    ))
                  )}
                </CardContent>
              </Card>
            </aside>
          </section>
        </TabsContent>

        <TabsContent value="strategy" className="w-full min-w-0">
          <StrategyForm projectId={projectId} record={strategy} saveAction={actions.saveStrategy} />
        </TabsContent>

        <TabsContent value="architecture" className="w-full min-w-0">
          <ArchitectureForm projectId={projectId} record={architecture} saveAction={actions.saveArchitecture} />
        </TabsContent>

        <TabsContent value="technologies" className="w-full min-w-0">
          <TechnologyManager projectId={projectId} technologies={technologies} actions={actions.technology} />
        </TabsContent>

        <TabsContent value="features" className="w-full min-w-0">
          <FeatureManager
            projectId={projectId}
            modules={modules}
            features={features}
            moduleActions={actions.module}
            featureActions={actions.feature}
            convertActions={actions.featureConvert}
          />
        </TabsContent>

        <TabsContent value="data" className="w-full min-w-0">
          <DataModelForm projectId={projectId} record={dataModel} saveAction={actions.saveDataModel} />
        </TabsContent>

        <TabsContent value="schedule" className="w-full min-w-0">
          <StageManager projectId={projectId} stages={stages} actions={actions.stage} />
        </TabsContent>

        <TabsContent value="documents" className="w-full min-w-0">
          <DocumentManager projectId={projectId} documents={documents} actions={actions.document} />
        </TabsContent>

        <TabsContent value="adr" className="w-full min-w-0">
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
        <LongField label="Problema que pretende resolver" name="problem" defaultValue={project.problem} rows={2} placeholder="Ex.: processos manuais em planilhas" />
        <LongField label="Objetivo principal" name="mainObjective" defaultValue={project.mainObjective} rows={2} placeholder="Ex.: centralizar a operação em um sistema" />
      </div>
      <LongField label="Público-alvo" name="targetAudience" defaultValue={project.targetAudience} rows={1} placeholder="Ex.: equipe comercial e gerentes" optional />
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
        <LongField label="Modelo de negócio" name="businessModel" defaultValue={project.businessModel} rows={1} placeholder="Ex.: assinatura mensal" optional />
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
          <Icon className="size-3.5 shrink-0 text-primary" />
        </div>
        <p className="mt-2 truncate text-lg font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-foreground">{children}</span>
    </div>
  );
}

function TimelineRow({
  icon: Icon,
  label,
  description,
}: {
  icon: typeof BookOpen;
  label: string;
  description: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <Icon className="size-3.5" />
      </span>
      <div className="min-w-0 space-y-0.5">
        <p className="font-medium text-foreground">{label}</p>
        <p className="break-words text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

function statusLabel(status: PlanningStatus) {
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

function statusTone(status: PlanningStatus): "success" | "secondary" | "warning" | "info" {
  if (status === "completed") return "success";
  if (status === "archived") return "secondary";
  if (status === "paused") return "warning";
  return "info";
}

function formatDate(value: Date | string | null | undefined) {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}

function toTime(value: Date | string | null | undefined) {
  if (!value) return 0;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}
