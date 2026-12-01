"use client";
import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import { toDateInputValue } from "@/lib/dates";
import { ChevronDown, ChevronUp } from "lucide-react";

type Opt = { id: string; name: string };
type UserOpt = { id: string; name: string; email?: string };
type DemandOpt = { id: string; title: string };
type Defaults = {
  title?: string; description?: string | null; categoryId?: string | null; type?: string; projectId?: string | null;
  demandId?: string | null; milestoneId?: string | null; assigneeId?: string | null; parentTaskId?: string | null;
  priority?: string; status?: string; startDate?: Date | null; dueDate?: Date | null; dueTime?: string | null; estimatedMinutes?: number | null; notes?: string | null;
};

export function TaskForm({ action, projects, categories, users = [], milestones = [], demands = [], parentTasks = [], defaultValues, submitLabel }: {
  action: (fd: FormData) => Promise<void>;
  projects: Opt[];
  categories: Opt[];
  users?: UserOpt[];
  milestones?: Opt[];
  demands?: DemandOpt[];
  parentTasks?: Opt[];
  defaultValues?: Defaults;
  submitLabel: string;
}) {
  const [type, setType] = useState(defaultValues?.type ?? "PROFISSIONAL");
  const [priority, setPriority] = useState(defaultValues?.priority ?? "MEDIA");
  const [status, setStatus] = useState(defaultValues?.status ?? "A_FAZER");
  const [categoryId, setCategoryId] = useState(defaultValues?.categoryId ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  const [demandId, setDemandId] = useState(defaultValues?.demandId ?? "");
  const [milestoneId, setMilestoneId] = useState(defaultValues?.milestoneId ?? "");
  const [assigneeId, setAssigneeId] = useState(defaultValues?.assigneeId ?? "");
  const [parentTaskId, setParentTaskId] = useState(defaultValues?.parentTaskId ?? "");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="type" value={type} /><input type="hidden" name="priority" value={priority} /><input type="hidden" name="status" value={status} /><input type="hidden" name="categoryId" value={categoryId} /><input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="demandId" value={demandId} /><input type="hidden" name="milestoneId" value={milestoneId} /><input type="hidden" name="assigneeId" value={assigneeId} /><input type="hidden" name="parentTaskId" value={parentTaskId} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">Campos marcados com * são obrigatórios. Demais são opcionais.</div>
      <FormSection title="Título" description="O que precisa ser feito.">
        <FormField label="Título" htmlFor="task-title" required hint="Nome curto e reconhecível para a tarefa.">
          <Input id="task-title" name="title" defaultValue={defaultValues?.title} placeholder="Ex.: Revisar relatório semanal" required />
        </FormField>
      </FormSection>
      <FormSection title="Essenciais" description="Prioridade e prazo.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Prioridade" hint="Padrão: Média.">
            <Select value={priority} onValueChange={(v) => setPriority(v ?? "MEDIA")}><SelectTrigger aria-label="Prioridade"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem></SelectContent></Select>
          </FormField>
          <FormField label="Prazo" htmlFor="task-due" hint="Data limite para concluir.">
            <Input id="task-due" type="date" name="dueDate" defaultValue={toDateInputValue(defaultValues?.dueDate)} />
          </FormField>
        </div>
      </FormSection>

      {/* Advanced options toggle */}
      <button
        type="button"
        onClick={() => setShowAdvanced(!showAdvanced)}
        className="flex w-full items-center justify-between rounded-lg border border-border/50 bg-muted/30 px-4 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted/50 transition-colors"
      >
        <span>{showAdvanced ? "Menos opções" : "Mais opções"}</span>
        {showAdvanced ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
      </button>

      {showAdvanced && (
        <>
          <FormSection title="Classificação" description="Categoria, projeto e tipo.">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Categoria" hint="Opcional.">
                <Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Categoria"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
              </FormField>
              <FormField label="Tipo" hint="Padrão: Profissional.">
                <Select value={type} onValueChange={(v) => setType(v ?? "PROFISSIONAL")}><SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PROFISSIONAL">Profissional</SelectItem><SelectItem value="PESSOAL">Pessoal</SelectItem><SelectItem value="ACADEMICO">Acadêmico</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select>
              </FormField>
              <FormField label="Projeto" hint="Opcional.">
                <Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
              </FormField>
              <FormField label="Status" hint="Padrão: A fazer.">
                <Select value={status} onValueChange={(v) => setStatus(v ?? "A_FAZER")}><SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="A_FAZER">A fazer</SelectItem><SelectItem value="EM_ANDAMENTO">Em andamento</SelectItem><SelectItem value="CONCLUIDA">Concluída</SelectItem><SelectItem value="CANCELADA">Cancelada</SelectItem></SelectContent></Select>
              </FormField>
            </div>
          </FormSection>
          <FormSection title="Vínculos" description="Responsável, milestone, demanda e tarefa pai.">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Responsável" hint="Opcional.">
                <Select value={assigneeId || "__none"} onValueChange={(v) => setAssigneeId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Responsável"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem responsável</SelectItem>{users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent></Select>
              </FormField>
              <FormField label="Milestone" hint="Marco ou sprint.">
                <Select value={milestoneId || "__none"} onValueChange={(v) => setMilestoneId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Milestone"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem milestone</SelectItem>{milestones.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent></Select>
              </FormField>
              <FormField label="Demanda" hint="Vincula a tarefa a uma demanda.">
                <Select value={demandId || "__none"} onValueChange={(v) => setDemandId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Demanda"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem demanda</SelectItem>{demands.map((d) => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}</SelectContent></Select>
              </FormField>
              <FormField label="Tarefa pai" hint="Deixe vazio para uma tarefa raiz.">
                <Select value={parentTaskId || "__none"} onValueChange={(v) => setParentTaskId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Tarefa pai"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem tarefa pai</SelectItem>{parentTasks.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
              </FormField>
            </div>
          </FormSection>
          <FormSection title="Agenda" description="Datas e horário.">
            <div className="grid gap-4 md:grid-cols-2">
              <FormField label="Início" htmlFor="task-start" hint="Quando a tarefa pode começar.">
                <Input id="task-start" type="date" name="startDate" defaultValue={toDateInputValue(defaultValues?.startDate)} />
              </FormField>
              <FormField label="Horário" htmlFor="task-time" hint="Complementa o prazo.">
                <Input id="task-time" type="time" name="dueTime" defaultValue={defaultValues?.dueTime ?? ""} />
              </FormField>
              <FormField label="Estimativa (min)" htmlFor="task-estimate" hint="Número inteiro em minutos.">
                <Input id="task-estimate" type="number" name="estimatedMinutes" min={0} defaultValue={defaultValues?.estimatedMinutes ?? ""} placeholder="Ex.: 60" />
              </FormField>
            </div>
          </FormSection>
          <FormSection title="Detalhes" description="Descrição e observações.">
            <FormField label="Descrição" htmlFor="task-description" hint="Contexto e o que deve ser feito.">
              <Textarea id="task-description" name="description" defaultValue={defaultValues?.description ?? ""} placeholder="Descreva a tarefa..." />
            </FormField>
            <FormField label="Observações" htmlFor="task-notes" hint="Links, bloqueios e lembretes.">
              <Textarea id="task-notes" name="notes" defaultValue={defaultValues?.notes ?? ""} placeholder="Notas adicionais..." />
            </FormField>
          </FormSection>
        </>
      )}
      <FormFooter cancelHref="/tasks">
        <Button type="submit" data-testid="task-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}