"use client";
import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

  function setStep(i: number, key: keyof Step, value: string) { setSteps((prev) => prev.map((s, idx) => idx === i ? { ...s, [key]: value, order: i + 1 } : s)); }
  function addStep() { setSteps((prev) => [...prev, { order: prev.length + 1, action: "", expected: "" }]); }
  function removeStep(i: number) { setSteps((prev) => prev.filter((_, idx) => idx !== i).map((s, idx) => ({ ...s, order: idx + 1 }))); }

  const effectivePlanId = planOptions.some((p) => p.id === planId) ? planId : (planOptions[0]?.id ?? "");
  const effectiveSuiteId = suiteOptions.some((s) => s.id === suiteId) ? suiteId : "";

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="planId" value={effectivePlanId} />
      <input type="hidden" name="suiteId" value={effectiveSuiteId} />
      <input type="hidden" name="priority" value={priority} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="stepsJson" value={JSON.stringify(steps.filter((s) => s.action.trim()).map((s, i) => ({ order: i + 1, action: s.action, expected: s.expected || "" })))} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2"><Label>Título</Label><Input name="title" defaultValue={defaultValues?.title} required  data-testid="qa-title" /></div>
        <div className="space-y-2"><Label>Categoria</Label><Input name="category" defaultValue={defaultValues?.category ?? ""} /></div>
        <div className="space-y-2"><Label>Projeto</Label><Select value={projectId} onValueChange={(v) => { setProjectId(v ?? ""); setPlanId(""); setSuiteId(""); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Plano</Label><Select value={effectivePlanId} onValueChange={(v) => { setPlanId(v ?? ""); setSuiteId(""); }}><SelectTrigger><SelectValue placeholder="Plano" /></SelectTrigger><SelectContent>{planOptions.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Suíte</Label><Select value={effectiveSuiteId || "__none"} onValueChange={(v) => setSuiteId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger><SelectValue placeholder="Sem suíte" /></SelectTrigger><SelectContent><SelectItem value="__none">Sem suíte</SelectItem>{suiteOptions.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Prioridade</Label><Select value={priority} onValueChange={(v) => setPriority(v ?? "MEDIA")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem></SelectContent></Select></div>
      </div>
      <div className="space-y-2"><Label>Status de organização</Label><Select value={status} onValueChange={(v) => setStatus(v ?? "ATIVO")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ATIVO">Ativo</SelectItem><SelectItem value="ARQUIVADO">Arquivado</SelectItem></SelectContent></Select></div>
      <div className="space-y-2"><Label>Descrição</Label><Textarea name="description" defaultValue={defaultValues?.description ?? ""} /></div>
      <div className="space-y-2"><Label>Pré-condições</Label><Textarea name="preconditions" defaultValue={defaultValues?.preconditions ?? ""} /></div>
      <div className="space-y-2">
        <div className="flex items-center justify-between"><Label>Passos de execução</Label><Button type="button" variant="outline" size="sm" onClick={addStep}><Plus className="size-4" />Passo</Button></div>
        <div className="space-y-2">{steps.map((step, i) => (
          <div key={i} className="grid gap-2 md:grid-cols-[40px_1fr_1fr_auto] items-start border rounded-md p-2">
            <div className="text-xs text-muted-foreground pt-2">#{i + 1}</div>
            <Input placeholder="Ação" value={step.action} onChange={(e) => setStep(i, "action", e.target.value)} />
            <Input placeholder="Resultado esperado (opcional)" value={step.expected ?? ""} onChange={(e) => setStep(i, "expected", e.target.value)} />
            <Button type="button" variant="ghost" size="icon" onClick={() => removeStep(i)} disabled={steps.length === 1}><Trash2 className="size-4" /></Button>
          </div>
        ))}</div>
      </div>
      <div className="space-y-2"><Label>Resultado esperado</Label><Textarea name="expectedResult" defaultValue={defaultValues?.expectedResult ?? ""} /></div>
      <Button type="submit" data-testid="qa-submit">{submitLabel}</Button>
    </form>
  );
}
