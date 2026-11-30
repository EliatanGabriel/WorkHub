"use client";
import { useMemo, useTransition, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";

type Plan = { id: string; name: string; projectId: string };
type Suite = { id: string; name: string; planId: string };
type Step = { order: number; action: string; expected?: string };
type CaseDefaults = { projectId?: string; planId?: string; suiteId?: string | null; title?: string; category?: string | null; priority?: string; status?: string; description?: string | null; preconditions?: string | null; expectedResult?: string | null; steps?: Step[] };

export function QaCaseForm({ action, projects, plans, suites, defaultValues, submitLabel }: {
  action: (fd: FormData) => Promise<void>;
  projects: { id: string; name: string }[];
  plans: Plan[];
  suites: Suite[];
  defaultValues?: CaseDefaults;
  submitLabel: string;
}) {
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? projects[0]?.id ?? "");
  const planOptions = useMemo(() => plans.filter((p) => p.projectId === projectId), [plans, projectId]);
  const [planId, setPlanId] = useState(defaultValues?.planId ?? planOptions[0]?.id ?? "");
  const suiteOptions = useMemo(() => suites.filter((s) => s.planId === planId), [suites, planId]);
  const [suiteId, setSuiteId] = useState(defaultValues?.suiteId ?? "");
  const [priority, setPriority] = useState(defaultValues?.priority ?? "MEDIA");
  const [status, setStatus] = useState(defaultValues?.status ?? "ATIVO");
  const [steps, setSteps] = useState<Step[]>(defaultValues?.steps?.length ? defaultValues.steps : [{ order: 1, action: "", expected: "" }]);
  const [pending, startTransition] = useTransition();

  function setStep(i: number, key: keyof Step, value: string) { setSteps((prev) => prev.map((s, idx) => idx === i ? { ...s, [key]: value, order: i + 1 } : s)); }
  function addStep() { setSteps((prev) => [...prev, { order: prev.length + 1, action: "", expected: "" }]); }
  function removeStep(i: number) { setSteps((prev) => prev.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, order: idx + 1 }))); }

  const effectivePlanId = planOptions.some((p) => p.id === planId) ? planId : (planOptions[0]?.id ?? "");
  const effectiveSuiteId = suiteOptions.some((s) => s.id === suiteId) ? suiteId : "";

  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="planId" value={effectivePlanId} />
      <input type="hidden" name="suiteId" value={effectiveSuiteId} />
      <input type="hidden" name="priority" value={priority} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="stepsJson" value={JSON.stringify(steps.filter((s) => s.action.trim()).map((s, i) => ({ order: i + 1, action: s.action, expected: s.expected || "" })))} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">Descreva os passos na ordem de execução. Passos sem ação não são salvos.</div>
      <FormSection title="Identificação" description="Título, categoria e onde o caso será organizado.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Título" htmlFor="qa-case-title" required>
            <Input id="qa-case-title" name="title" defaultValue={defaultValues?.title} required data-testid="qa-title" placeholder="Ex.: Login com usuário bloqueado" />
          </FormField>
          <FormField label="Categoria" htmlFor="qa-case-category" hint="Texto livre, ex.: Autenticação.">
            <Input id="qa-case-category" name="category" defaultValue={defaultValues?.category ?? ""} placeholder="Autenticação" />
          </FormField>
          <FormField label="Projeto" hint="Trocar o projeto limpa plano e suíte.">
            <Select value={projectId} onValueChange={(v) => { setProjectId(v ?? ""); setPlanId(""); setSuiteId(""); }}><SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger><SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Plano" hint="Primeiro plano do projeto por padrão.">
            <Select value={effectivePlanId} onValueChange={(v) => { setPlanId(v ?? ""); setSuiteId(""); }}><SelectTrigger aria-label="Plano"><SelectValue placeholder="Plano" /></SelectTrigger><SelectContent>{planOptions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Suíte" hint="Opcional.">
            <Select value={effectiveSuiteId || "__none"} onValueChange={(v) => setSuiteId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Suíte"><SelectValue placeholder="Sem suíte" /></SelectTrigger><SelectContent><SelectItem value="__none">Sem suíte</SelectItem>{suiteOptions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Prioridade" hint="Padrão: Média.">
            <Select value={priority} onValueChange={(v) => setPriority(v ?? "MEDIA")}><SelectTrigger aria-label="Prioridade"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem></SelectContent></Select>
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Organização" description="Status de organização do caso, não o resultado da execução.">
        <FormField label="Status de organização" hint="Ativo ou arquivado.">
          <Select value={status} onValueChange={(v) => setStatus(v ?? "ATIVO")}><SelectTrigger aria-label="Status de organização"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ATIVO">Ativo</SelectItem><SelectItem value="ARQUIVADO">Arquivado</SelectItem></SelectContent></Select>
        </FormField>
      </FormSection>
      <FormSection title="Contexto" description="O que o executador precisa saber antes de começar.">
        <FormField label="Descrição" htmlFor="qa-case-description" hint="Visão geral do cenário.">
          <Textarea id="qa-case-description" name="description" defaultValue={defaultValues?.description ?? ""} placeholder="Descreva o caso..." />
        </FormField>
        <FormField label="Pré-condições" htmlFor="qa-case-preconditions" hint="Ambiente, dados e acessos necessários.">
          <Textarea id="qa-case-preconditions" name="preconditions" defaultValue={defaultValues?.preconditions ?? ""} placeholder="Ex.: usuário bloqueado disponível" />
        </FormField>
      </FormSection>
      <FormSection title="Passos de execução" description="Ação obrigatória; resultado esperado opcional por passo.">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{steps.filter((s) => s.action.trim()).length} passos com ação</p>
          <Button type="button" variant="outline" size="sm" onClick={addStep}><Plus className="size-4" />Passo</Button>
        </div>
        <div className="space-y-2">{steps.map((step, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-[40px_1fr_1fr_auto] items-start border rounded-md p-2">
            <div className="text-xs text-muted-foreground pt-2">#{i + 1}</div>
            <Input aria-label={`Ação do passo ${i + 1}`} placeholder="Ação" value={step.action} onChange={(e) => setStep(i, "action", e.target.value)} />
            <Input aria-label={`Resultado esperado do passo ${i + 1}`} placeholder="Resultado esperado (opcional)" value={step.expected ?? ""} onChange={(e) => setStep(i, "expected", e.target.value)} />
            <Button type="button" variant="ghost" size="icon" aria-label={`Remover passo ${i + 1}`} onClick={() => removeStep(i)} disabled={steps.length === 1}><Trash2 className="size-4" /></Button>
          </div>
        ))}</div>
      </FormSection>
      <FormSection title="Resultado" description="O resultado global esperado para o caso.">
        <FormField label="Resultado esperado" htmlFor="qa-case-expected" hint="O que deve acontecer ao final da execução.">
          <Textarea id="qa-case-expected" name="expectedResult" defaultValue={defaultValues?.expectedResult ?? ""} placeholder="Ex.: acesso negado com mensagem clara" />
        </FormField>
      </FormSection>
      <FormFooter cancelHref="/qa/cases">
        <Button type="submit" data-testid="qa-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
