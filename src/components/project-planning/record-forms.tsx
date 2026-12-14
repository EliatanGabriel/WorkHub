"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FormAction, FormError, LongField, usePlanningAction } from "./planning-ui";
import type { ArchitectureRecord, DataModelRecord, StrategyRecord } from "./types";

type SaveAction = (formData: FormData) => Promise<void>;

export function StrategyForm({ projectId, record, saveAction }: { projectId: string; record: StrategyRecord | null; saveAction: SaveAction }) {
  const { pending, error, run } = usePlanningAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Planejamento estratégico</CardTitle>
        <CardDescription>Documente a visão, o problema, a solução e o valor entregue.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={(fd) => run(() => saveAction(fd), "Planejamento estratégico salvo")} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid gap-4 lg:grid-cols-2">
            <LongField label="Visão geral do projeto" name="vision" defaultValue={record?.vision} rows={4} />
            <LongField label="Objetivos específicos" name="specificObjectives" defaultValue={record?.specificObjectives} rows={4} hint="Um objetivo por linha." />
            <LongField label="Problema identificado" name="identifiedProblem" defaultValue={record?.identifiedProblem} rows={4} />
            <LongField label="Solução proposta" name="proposedSolution" defaultValue={record?.proposedSolution} rows={4} />
            <LongField label="Público-alvo" name="targetAudience" defaultValue={record?.targetAudience} rows={3} />
            <LongField label="Diferenciais competitivos" name="differentiators" defaultValue={record?.differentiators} rows={3} />
            <LongField label="Proposta de valor" name="valueProposition" defaultValue={record?.valueProposition} rows={3} />
            <LongField label="Possíveis fontes de receita" name="revenueSources" defaultValue={record?.revenueSources} rows={3} />
          </div>
          <LongField label="Requisitos e restrições" name="requirementsConstraints" defaultValue={record?.requirementsConstraints} rows={4} />
          <FormError message={error} />
          <FormAction pending={pending} label="Salvar planejamento estratégico" />
        </form>
      </CardContent>
    </Card>
  );
}

export function ArchitectureForm({ projectId, record, saveAction }: { projectId: string; record: ArchitectureRecord | null; saveAction: SaveAction }) {
  const { pending, error, run } = usePlanningAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Arquitetura e estrutura técnica</CardTitle>
        <CardDescription>Defina como o sistema será construído e organizado.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={(fd) => run(() => saveAction(fd), "Arquitetura salva")} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid gap-4 lg:grid-cols-2">
            <LongField label="Tipo de arquitetura" name="architectureType" defaultValue={record?.architectureType} rows={2} placeholder="Ex.: Monolito modular, microsserviços..." />
            <LongField label="Organização do sistema" name="systemOrganization" defaultValue={record?.systemOrganization} rows={2} />
            <LongField label="Frontend" name="frontend" defaultValue={record?.frontend} rows={2} />
            <LongField label="Backend" name="backend" defaultValue={record?.backend} rows={2} />
            <LongField label="Banco de dados" name="database" defaultValue={record?.database} rows={2} />
            <LongField label="APIs e integrações" name="apisIntegrations" defaultValue={record?.apisIntegrations} rows={2} />
            <LongField label="Autenticação e autorização" name="authAuthorization" defaultValue={record?.authAuthorization} rows={2} />
            <LongField label="Hospedagem e infraestrutura" name="hostingInfrastructure" defaultValue={record?.hostingInfrastructure} rows={2} />
          </div>
          <LongField label="Ambientes (dev, homologação, produção)" name="environments" defaultValue={record?.environments} rows={3} />
          <LongField label="Estrutura de pastas" name="folderStructure" defaultValue={record?.folderStructure} rows={8} placeholder="src/\n  app/\n  components/\n  modules/" />
          <LongField label="Observações sobre a organização do código" name="folderStructureNotes" defaultValue={record?.folderStructureNotes} rows={3} />
          <div className="grid gap-4 lg:grid-cols-2">
            <LongField label="Fluxo de funcionamento" name="flowDescription" defaultValue={record?.flowDescription} rows={4} />
            <LongField label="Fluxos importantes" name="importantFlows" defaultValue={record?.importantFlows} rows={4} hint="Descreva os fluxos críticos de ponta a ponta." />
          </div>
          <LongField label="Regras de negócio" name="businessRules" defaultValue={record?.businessRules} rows={4} hint="Uma regra por linha." />
          <FormError message={error} />
          <FormAction pending={pending} label="Salvar arquitetura" />
        </form>
      </CardContent>
    </Card>
  );
}

export function DataModelForm({ projectId, record, saveAction }: { projectId: string; record: DataModelRecord | null; saveAction: SaveAction }) {
  const { pending, error, run } = usePlanningAction();
  return (
    <Card>
      <CardHeader>
        <CardTitle>Banco de dados e modelagem</CardTitle>
        <CardDescription>Registre entidades, campos, relacionamentos e decisões de modelo.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={(fd) => run(() => saveAction(fd), "Modelagem salva")} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          <LongField label="Banco de dados escolhido" name="databaseChoice" defaultValue={record?.databaseChoice} rows={2} />
          <div className="grid gap-4 lg:grid-cols-2">
            <LongField label="Entidades" name="entities" defaultValue={record?.entities} rows={4} />
            <LongField label="Tabelas" name="tables" defaultValue={record?.tables} rows={4} />
            <LongField label="Campos" name="fields" defaultValue={record?.fields} rows={4} />
            <LongField label="Tipos de dados" name="dataTypes" defaultValue={record?.dataTypes} rows={4} />
            <LongField label="Relacionamentos" name="relationships" defaultValue={record?.relationships} rows={4} />
            <LongField label="Regras de integridade" name="integrityRules" defaultValue={record?.integrityRules} rows={4} />
          </div>
          <LongField label="Diagramas e modelos de dados" name="diagram" defaultValue={record?.diagram} rows={8} placeholder="Cole aqui um Mermaid, SQL DDL ou descrição do diagrama." />
          <LongField label="Observações" name="notes" defaultValue={record?.notes} rows={3} />
          <FormError message={error} />
          <FormAction pending={pending} label="Salvar modelagem" />
        </form>
      </CardContent>
    </Card>
  );
}
