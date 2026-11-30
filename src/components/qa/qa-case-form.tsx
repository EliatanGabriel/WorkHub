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
type ChecklistItem = { title: string; done: boolean };
type DemandOption = { id: string; title: string; projectId: string | null; acceptanceCriteria?: string | null; checklist?: ChecklistItem[] };
type CaseDefaults = {
  projectId?: string; planId?: string; suiteId?: string | null; demandId?: string | null;
  title?: string; category?: string | null; priority?: string; status?: string;
  description?: string | null; preconditions?: string | null; expectedResult?: string | null;
  acceptanceCriteria?: string | null; checklist?: ChecklistItem[]; steps?: Step[];
};

export function QaCaseForm({ action, projects, plans, suites, demands = [], defaultValues, submitLabel }: {
  action: (fd: FormData) => Promise<void>;
  projects: { id: string; name: string }[];
  plans: Plan[];
  suites: Suite[];
  demands?: DemandOption[];
  defaultValues?: CaseDefaults;
  submitLabel: string;
}) {
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? projects[0]?.id ?? "");
  const planOptions = useMemo(() => plans.filter((p) => p.projectId === projectId), [plans, projectId]);
  const [planId, setPlanId] = useState(defaultValues?.planId ?? planOptions[0]?.id ?? "");
  const suiteOptions = useMemo(() => suites.filter((s) => s.planId === planId), [suites, planId]);
  const [suiteId, setSuiteId] = useState(defaultValues?.suiteId ?? "");
  const demandOptions = useMemo(() => demands.filter((d) => d.projectId === projectId), [demands, projectId]);
  const [demandId, setDemandId] = useState(defaultValues?.demandId ?? "");
  const [priority, setPriority] = useState(defaultValues?.priority ?? "MEDIA");
  const [status, setStatus] = useState(defaultValues?.status ?? "ATIVO");
  const [steps, setSteps] = useState<Step[]>(defaultValues?.steps?.length ? defaultValues.steps : [{ order: 1, action: "", expected: "" }]);
  const [acceptanceCriteria, setAcceptanceCriteria] = useState(defaultValues?.acceptanceCriteria ?? "");
  const [checklist, setChecklist] = useState<ChecklistItem[]>(defaultValues?.checklist ?? []);
  const [pending, startTransition] = useTransition();

  function setStep(i: number, key: keyof Step, value: string) { setSteps((prev) => prev.map((s, idx) => idx === i ? { ...s, [key]: value, order: i + 1 } : s)); }
  function addStep() { setSteps((prev) => [...prev, { order: prev.length + 1, action: "", expected: "" }]); }
  function removeStep(i: number) { setSteps((prev) => prev.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, order: idx + 1 }))); }
  function setChecklistItem(i: number, key: keyof ChecklistItem, value: string | boolean) {
    setChecklist((prev) => prev.map((item, idx) => {
      if (idx !== i) return item;
      return key === "title" ? { ...item, title: String(value) } : { ...item, done: value === true };
    }));
  }
  function selectDemand(value: string | null) {
    const normalized = value === null || value === "__none" ? "" : value;
    setDemandId(normalized);
    const demand = demands.find((d) => d.id === normalized);
    if (!demand) return;
    if (!acceptanceCriteria.trim() && demand.acceptanceCriteria) setAcceptanceCriteria(demand.acceptanceCriteria);
    if (!checklist.length && demand.checklist?.length) setChecklist(demand.checklist.map((item) => ({ title: item.title, done: item.done === true })));
  }

  const effectivePlanId = planOptions.some((p) => p.id === planId) ? planId : (planOptions[0]?.id ?? "");
  const effectiveSuiteId = suiteOptions.some((s) => s.id === suiteId) ? suiteId : "";
  const effectiveDemandId = demandOptions.some((d) => d.id === demandId) ? demandId : (defaultValues?.demandId && demandOptions.some((d) => d.id === defaultValues.demandId) ? defaultValues.demandId : "");

  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="planId" value={effectivePlanId} />
      <input type="hidden" name="suiteId" value={effectiveSuiteId} />
      <input type="hidden" name="demandId" value={effectiveDemandId} />
      <input type="hidden" name="acceptanceCriteria" value={acceptanceCriteria} />
      <input type="hidden" name="priority" value={priority} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="stepsJson" value={JSON.stringify(steps.filter((s) => s.action.trim()).map((s, i) => ({ order: i + 1, action: s.action, expected: s.expected || "" })))} />
      <input type="hidden" name="checklistJson" value={JSON.stringify(checklist.filter((item) => item.title.trim()).map((item) => ({ title: item.title.trim(), done: item.done === true })))} />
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
            <Select value={projectId} onValueChange={(v) => { setProjectId(v ?? ""); setPlanId(""); setSuiteId(""); setDemandId(""); }}><SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger><SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Plano" hint="Primeiro plano do projeto por padrão.">
            <Select value={effectivePlanId} onValueChange={(v) => { setPlanId(v ?? ""); setSuiteId(""); }}><SelectTrigger aria-label="Plano"><SelectValue placeholder="Plano" /></SelectTrigger><SelectContent>{planOptions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Suíte" hint="Opcional.">
            <Select value={effectiveSuiteId || "__none"} onValueChange={(v) => setSuiteId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Suíte"><SelectValue placeholder="Sem suíte" /></SelectTrigger><SelectContent><SelectItem value="__none">Sem suíte</SelectItem>{suiteOptions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Demanda vinculada" hint="Opcional; traz critérios e checklist da demanda quando vazios.">
            <Select value={effectiveDemandId || "__none"} onValueChange={selectDemand}><SelectTrigger aria-label="Demanda vinculada"><SelectValue placeholder="Sem demanda" /></SelectTrigger><SelectContent><SelectItem value="__none">Sem demanda</SelectItem>{demandOptions.map((d) => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}</SelectContent></Select>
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
      <FormSection title="Critérios de aceite" description="Texto e itens copiados da demanda vinculada quando deixados em branco.">
        <FormField label="Critérios de aceite" htmlFor="qa-case-acceptance" hint="Opcional;preenchido automaticamente pela demanda se vazio.">
          <Textarea id="qa-case-acceptance" value={acceptanceCriteria} onChange={(e) => setAcceptanceCriteria(e.target.value)} placeholder="Ex.: o acesso deve ser negado com mensagem clara" />
        </FormField>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{checklist.length} item(ns) de checklist</p>
          <Button type="button" variant="outline" size="sm" onClick={() => setChecklist((prev) => [...prev, { title: "", done: false }])}><Plus className="size-4" />Item</Button>
        </div>
        <div className="space-y-2">{checklist.map((item, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-[1fr_auto_auto] items-center border rounded-md p-2">
            <Input aria-label={`Título do item ${i + 1}`} placeholder="Critério aceito" value={item.title} onChange={(e) => setChecklistItem(i, "title", e.target.value)} />
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={item.done} onChange={(e) => setChecklistItem(i, "done", e.target.checked)} aria-label={`Item ${i + 1} concluído`} />Concluído</label>
            <Button type="button" variant="ghost" size="icon" aria-label={`Remover item ${i + 1}`} onClick={() => setChecklist((prev) => prev.filter((_, idx) => idx !== i))}><Trash2 className="size-4" /></Button>
          </div>
        ))}</div>
      </FormSection>
      <FormFooter cancelHref="/qa/cases">
        <Button type="submit" data-testid="qa-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
