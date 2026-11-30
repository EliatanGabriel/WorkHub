"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import { toDateInputValue } from "@/lib/dates";

type ProjectOpt = { id: string; name: string };
type UserOpt = { id: string; name: string; email?: string };
type MilestoneOpt = { id: string; name: string; projectId?: string };
type DemandData = {
  title?: string; description?: string | null; type?: string; projectId?: string | null;
  assigneeId?: string | null; milestoneId?: string | null;
  priority?: string; status?: string; dueDate?: Date | null; acceptanceCriteria?: string | null; technicalNotes?: string | null;
};

export function DemandForm({ action, initial, projects, users, milestones, submitLabel }: { action: (fd: FormData) => Promise<void>; initial?: DemandData; projects: ProjectOpt[]; users: UserOpt[]; milestones: MilestoneOpt[]; submitLabel: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">Descreva o problema ou a entrega. Critérios claros ajudam a validar a demanda depois.</div>
      <FormSection title="Identificação" description="O que será feito e por quê.">
        <FormField label="Título" htmlFor="title" required hint="Use um título curto e reconhecível.">
          <Input id="title" name="title" data-testid="demand-title" defaultValue={initial?.title} placeholder="Ex.: Corrigir falha no login" required />
        </FormField>
        <FormField label="Descrição" htmlFor="description" hint="Contexto, comportamento atual e resultado esperado.">
          <Textarea id="description" name="description" defaultValue={initial?.description ?? ""} placeholder="Descreva a demanda..." />
        </FormField>
      </FormSection>
      <FormSection title="Classificação" description="Defina tipo, prioridade e etapa atual.">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Tipo" hint="Bug, melhoria, implementação ou tarefa.">
            <Select name="type" defaultValue={initial?.type ?? "TAREFA"}><SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger><SelectContent>
              <SelectItem value="BUG">Bug</SelectItem><SelectItem value="MELHORIA">Melhoria</SelectItem><SelectItem value="IMPLEMENTACAO">Implementação</SelectItem><SelectItem value="TAREFA">Tarefa</SelectItem>
            </SelectContent></Select>
          </FormField>
          <FormField label="Prioridade" hint="Padrão: Média.">
            <Select name="priority" defaultValue={initial?.priority ?? "MEDIA"}><SelectTrigger aria-label="Prioridade"><SelectValue /></SelectTrigger><SelectContent>
              <SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem>
            </SelectContent></Select>
          </FormField>
          <FormField label="Status" hint="Padrão: Backlog.">
            <Select name="status" defaultValue={initial?.status ?? "BACKLOG"}><SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger><SelectContent>
              <SelectItem value="BACKLOG">Backlog</SelectItem><SelectItem value="A_FAZER">A fazer</SelectItem><SelectItem value="EM_ANDAMENTO">Em andamento</SelectItem><SelectItem value="EM_REVISAO">Em revisão</SelectItem><SelectItem value="CONCLUIDA">Concluída</SelectItem><SelectItem value="CANCELADA">Cancelada</SelectItem>
            </SelectContent></Select>
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Planejamento" description="Projeto e prazo são opcionais.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Projeto" hint="Deixe sem projeto se a demanda não estiver vinculada.">
            <Select name="projectId" defaultValue={initial?.projectId ?? ""}><SelectTrigger aria-label="Projeto"><SelectValue placeholder="Sem projeto" /></SelectTrigger><SelectContent>
              <SelectItem value="">Sem projeto</SelectItem>
              {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
            </SelectContent></Select>
          </FormField>
          <FormField label="Prazo" htmlFor="dueDate" hint="Data limite para a entrega.">
            <Input id="dueDate" name="dueDate" type="date" defaultValue={toDateInputValue(initial?.dueDate)} />
          </FormField>
          <FormField label="Responsável" hint="Opcional.">
            <Select name="assigneeId" defaultValue={initial?.assigneeId ?? ""}><SelectTrigger aria-label="Responsável"><SelectValue placeholder="Sem responsável" /></SelectTrigger><SelectContent>
              <SelectItem value="">Sem responsável</SelectItem>
              {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
            </SelectContent></Select>
          </FormField>
          <FormField label="Milestone" hint="Opcional. Marcos e sprints do projeto.">
            <Select name="milestoneId" defaultValue={initial?.milestoneId ?? ""}><SelectTrigger aria-label="Milestone"><SelectValue placeholder="Sem milestone" /></SelectTrigger><SelectContent>
              <SelectItem value="">Sem milestone</SelectItem>
              {milestones.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
            </SelectContent></Select>
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Aceite e notas técnicas" description="Critérios de aceite orientam testes; notas técnicas ficam internas.">
        <FormField label="Critérios de aceite" htmlFor="acceptanceCriteria" hint="Um critério por linha facilita a conferência.">
          <Textarea id="acceptanceCriteria" name="acceptanceCriteria" defaultValue={initial?.acceptanceCriteria ?? ""} placeholder="- O usuário consegue...&#10;- O sistema exibe..." />
        </FormField>
        <FormField label="Observações técnicas" htmlFor="technicalNotes" hint="Decisões de implementação, dependências e riscos.">
          <Textarea id="technicalNotes" name="technicalNotes" defaultValue={initial?.technicalNotes ?? ""} placeholder="Notas para quem for implementar..." />
        </FormField>
      </FormSection>
      <FormFooter cancelHref="/demands">
        <Button type="submit" data-testid="demand-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
