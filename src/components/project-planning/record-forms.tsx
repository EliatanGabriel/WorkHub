"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DatalistField,
  FormAction,
  FormError,
  LongField,
  OptionalDetails,
  TextInputField,
  usePlanningAction,
} from "./planning-ui";
import type { ArchitectureRecord, DataModelRecord, StrategyRecord } from "./types";

type SaveAction = (formData: FormData) => Promise<void>;

export function StrategyForm({ projectId, record, saveAction }: { projectId: string; record: StrategyRecord | null; saveAction: SaveAction }) {
  const { pending, error, run } = usePlanningAction();
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle>Estratégia</CardTitle>
        <CardDescription>Escreva o essencial em uma frase cada. O restante é opcional.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={(fd) => run(() => saveAction(fd), "Planejamento estratégico salvo")} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          <TextInputField label="Visão do projeto" name="vision" defaultValue={record?.vision} placeholder="Ex.: Sistema único para acompanhar vendas e estoque" />
          <div className="grid gap-4 lg:grid-cols-2">
            <LongField label="Problema" name="identifiedProblem" defaultValue={record?.identifiedProblem} rows={2} placeholder="O que dói hoje, em uma frase?" />
            <LongField label="Solução proposta" name="proposedSolution" defaultValue={record?.proposedSolution} rows={2} placeholder="O que vamos construir?" />
          </div>
          <OptionalDetails label="Completar a estratégia (opcional)">
            <div className="grid gap-4 lg:grid-cols-2">
              <LongField label="Objetivos específicos" name="specificObjectives" defaultValue={record?.specificObjectives} rows={2} optional hint="Um objetivo por linha." />
              <TextInputField label="Público-alvo" name="targetAudience" defaultValue={record?.targetAudience} placeholder="Ex.: pequenas lojas" optional />
              <LongField label="Diferenciais" name="differentiators" defaultValue={record?.differentiators} rows={2} placeholder="Por que este, e não outro?" optional />
              <LongField label="Proposta de valor" name="valueProposition" defaultValue={record?.valueProposition} rows={2} placeholder="Qual resultado o usuário percebe?" optional />
              <LongField label="Fontes de receita" name="revenueSources" defaultValue={record?.revenueSources} rows={2} placeholder="Ex.: assinatura mensal" optional />
              <LongField label="Requisitos e restrições" name="requirementsConstraints" defaultValue={record?.requirementsConstraints} rows={2} placeholder="Limites, prazos e regras fixas" optional />
            </div>
          </OptionalDetails>
          <FormError message={error} />
          <FormAction pending={pending} label="Salvar estratégia" />
        </form>
      </CardContent>
    </Card>
  );
}

export function ArchitectureForm({ projectId, record, saveAction }: { projectId: string; record: ArchitectureRecord | null; saveAction: SaveAction }) {
  const { pending, error, run } = usePlanningAction();
  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle>Arquitetura</CardTitle>
        <CardDescription>Escolha ou escreva rapidinho o essencial. Detalhes só se precisar.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={(fd) => run(() => saveAction(fd), "Arquitetura salva")} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid gap-4 md:grid-cols-2">
            <DatalistField
              label="Tipo de arquitetura"
              name="architectureType"
              defaultValue={record?.architectureType}
              placeholder="Monolito modular…"
              options={["Monolito modular", "Microsserviços", "Arquitetura em camadas", "Cliente-servidor", "Serverless", "MVC", "Arquitetura hexagonal"]}
            />
            <TextInputField label="Organização do sistema" name="systemOrganization" defaultValue={record?.systemOrganization} placeholder="Ex.: web + API + banco" optional />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <TextInputField label="Frontend" name="frontend" defaultValue={record?.frontend} placeholder="Ex.: Next.js + Tailwind" />
            <TextInputField label="Backend" name="backend" defaultValue={record?.backend} placeholder="Ex.: Next.js (API)" />
            <TextInputField label="Banco de dados" name="database" defaultValue={record?.database} placeholder="Ex.: PostgreSQL" />
          </div>
          <OptionalDetails label="APIs, autenticação, hospedagem e fluxos (opcional)">
            <div className="grid gap-4 lg:grid-cols-2">
              <LongField label="APIs e integrações" name="apisIntegrations" defaultValue={record?.apisIntegrations} rows={2} optional placeholder="Serviços externos usados" />
              <LongField label="Autenticação e autorização" name="authAuthorization" defaultValue={record?.authAuthorization} rows={2} optional placeholder="Ex.: e-mail/senha + papéis" />
              <LongField label="Hospedagem e infraestrutura" name="hostingInfrastructure" defaultValue={record?.hostingInfrastructure} rows={2} optional />
              <LongField label="Ambientes" name="environments" defaultValue={record?.environments} rows={2} optional placeholder="Ex.: dev · homologação · produção" />
            </div>
            <LongField label="Estrutura de pastas" name="folderStructure" defaultValue={record?.folderStructure} rows={4} optional placeholder={"src/\n  app/\n  components/\n  modules/"} />
            <div className="grid gap-4 lg:grid-cols-2">
              <LongField label="Como funciona" name="flowDescription" defaultValue={record?.flowDescription} rows={2} optional placeholder="Fluxo principal em 1-2 frases" />
              <LongField label="Fluxos importantes" name="importantFlows" defaultValue={record?.importantFlows} rows={2} optional />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <LongField label="Observações sobre o código" name="folderStructureNotes" defaultValue={record?.folderStructureNotes} rows={2} optional />
              <LongField label="Regras de negócio" name="businessRules" defaultValue={record?.businessRules} rows={2} optional hint="Uma regra por linha." />
            </div>
          </OptionalDetails>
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
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle>Banco de dados</CardTitle>
        <CardDescription>Só o banco e as entidades já ajudam. O resto é bônus.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={(fd) => run(() => saveAction(fd), "Modelagem salva")} className="space-y-4">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid gap-4 md:grid-cols-3">
            <DatalistField
              label="Banco escolhido"
              name="databaseChoice"
              defaultValue={record?.databaseChoice}
              placeholder="PostgreSQL…"
              options={["PostgreSQL", "SQLite", "MySQL", "MariaDB", "MongoDB", "Redis", "Supabase"]}
            />
            <TextInputField label="Entidades" name="entities" defaultValue={record?.entities} placeholder="Ex.: Usuário, Pedido, Item" />
            <TextInputField label="Tabelas" name="tables" defaultValue={record?.tables} placeholder="Ex.: users, orders, items" />
          </div>
          <OptionalDetails label="Campos, relacionamentos e diagrama (opcional)">
            <div className="grid gap-4 lg:grid-cols-2">
              <LongField label="Campos" name="fields" defaultValue={record?.fields} rows={2} optional placeholder="Ex.: users: nome, e-mail único" />
              <LongField label="Tipos de dados" name="dataTypes" defaultValue={record?.dataTypes} rows={2} optional />
              <LongField label="Relacionamentos" name="relationships" defaultValue={record?.relationships} rows={2} optional placeholder="Ex.: um usuário tem vários pedidos" />
              <LongField label="Regras de integridade" name="integrityRules" defaultValue={record?.integrityRules} rows={2} optional />
            </div>
            <LongField label="Diagrama / DDL" name="diagram" defaultValue={record?.diagram} rows={4} optional placeholder="Cole um Mermaid ou SQL — ou descreva em uma linha." />
            <LongField label="Observações" name="notes" defaultValue={record?.notes} rows={2} optional />
          </OptionalDetails>
          <FormError message={error} />
          <FormAction pending={pending} label="Salvar modelagem" />
        </form>
      </CardContent>
    </Card>
  );
}
