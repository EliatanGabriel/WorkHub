"use client";
import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";

type PlanDefaults = { projectId?: string; name?: string; status?: string; description?: string | null; objective?: string | null; scope?: string | null; preconditions?: string | null };
type Props = { action: (fd: FormData) => Promise<void>; projects: { id: string; name: string }[]; defaultValues?: PlanDefaults; submitLabel: string };

export function QaPlanForm({ action, projects, defaultValues, submitLabel }: Props) {
  const [status, setStatus] = useState(defaultValues?.status ?? "RASCUNHO");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? projects[0]?.id ?? "");
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="projectId" value={projectId} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">Defina o que será testado. Depois crie suítes e casos dentro do plano.</div>
      <FormSection title="Identificação" description="Nome do plano e projeto associado.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Nome" htmlFor="qa-plan-name" required hint="Ex.: Regressão de autenticação.">
            <Input id="qa-plan-name" name="name" defaultValue={defaultValues?.name} required data-testid="qa-name" placeholder="Nome do plano" />
          </FormField>
          <FormField label="Projeto" hint="Obrigatório. O primeiro projeto é selecionado por padrão.">
            <Select value={projectId} onValueChange={(v) => setProjectId(v ?? "")}><SelectTrigger aria-label="Projeto"><SelectValue placeholder="Projeto" /></SelectTrigger><SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Organização" description="Planos em rascunho podem ser revisados antes de ativar.">
        <FormField label="Status" hint="Padrão: Rascunho.">
          <Select value={status} onValueChange={(v) => setStatus(v ?? "RASCUNHO")}><SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="RASCUNHO">Rascunho</SelectItem><SelectItem value="ATIVO">Ativo</SelectItem><SelectItem value="CONCLUIDO">Concluído</SelectItem><SelectItem value="ARQUIVADO">Arquivado</SelectItem></SelectContent></Select>
        </FormField>
      </FormSection>
      <FormSection title="Documentação" description="Explique o objetivo, os limites e o que precisa estar pronto.">
        <FormField label="Descrição" htmlFor="qa-plan-description" hint="Visão geral do plano.">
          <Textarea id="qa-plan-description" name="description" defaultValue={defaultValues?.description ?? ""} placeholder="Descreva o plano..." />
        </FormField>
        <FormField label="Objetivo" htmlFor="qa-plan-objective" hint="O que a execução deste plano deve garantir.">
          <Textarea id="qa-plan-objective" name="objective" defaultValue={defaultValues?.objective ?? ""} placeholder="Ex.: validar o fluxo completo de login" />
        </FormField>
        <FormField label="Escopo" htmlFor="qa-plan-scope" hint="O que está incluído e o que fica de fora.">
          <Textarea id="qa-plan-scope" name="scope" defaultValue={defaultValues?.scope ?? ""} placeholder="Inclui... / Não inclui..." />
        </FormField>
        <FormField label="Pré-condições gerais" htmlFor="qa-plan-preconditions" hint="Ambiente, dados e acessos necessários.">
          <Textarea id="qa-plan-preconditions" name="preconditions" defaultValue={defaultValues?.preconditions ?? ""} placeholder="Ex.: usuário de teste ativo" />
        </FormField>
      </FormSection>
      <FormFooter cancelHref="/qa/plans">
        <Button type="submit" data-testid="qa-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
