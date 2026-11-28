"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toDateInputValue } from "@/lib/dates";

type ProjectOpt = { id: string; name: string };
type DemandData = {
  title?: string; description?: string | null; type?: string; projectId?: string | null;
  priority?: string; status?: string; dueDate?: Date | null; acceptanceCriteria?: string | null; technicalNotes?: string | null;
};

export function DemandForm({ action, initial, projects, submitLabel }: { action: (fd: FormData) => Promise<void>; initial?: DemandData; projects: ProjectOpt[]; submitLabel: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-4">
      <div className="space-y-2"><Label htmlFor="title">Título</Label><Input id="title" name="title" data-testid="demand-title" defaultValue={initial?.title} required /></div>
      <div className="space-y-2"><Label htmlFor="description">Descrição</Label><Textarea id="description" name="description" defaultValue={initial?.description ?? ""} /></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2"><Label>Tipo</Label><Select name="type" defaultValue={initial?.type ?? "TAREFA"}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
          <SelectItem value="BUG">Bug</SelectItem><SelectItem value="MELHORIA">Melhoria</SelectItem><SelectItem value="IMPLEMENTACAO">Implementação</SelectItem><SelectItem value="TAREFA">Tarefa</SelectItem>
        </SelectContent></Select></div>
        <div className="space-y-2"><Label>Prioridade</Label><Select name="priority" defaultValue={initial?.priority ?? "MEDIA"}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
          <SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem>
        </SelectContent></Select></div>
        <div className="space-y-2"><Label>Status</Label><Select name="status" defaultValue={initial?.status ?? "BACKLOG"}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>
          <SelectItem value="BACKLOG">Backlog</SelectItem><SelectItem value="A_FAZER">A fazer</SelectItem><SelectItem value="EM_ANDAMENTO">Em andamento</SelectItem><SelectItem value="EM_REVISAO">Em revisão</SelectItem><SelectItem value="CONCLUIDA">Concluída</SelectItem><SelectItem value="CANCELADA">Cancelada</SelectItem>
        </SelectContent></Select></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Projeto</Label><Select name="projectId" defaultValue={initial?.projectId ?? ""}><SelectTrigger><SelectValue placeholder="Sem projeto" /></SelectTrigger><SelectContent>
          <SelectItem value="">Sem projeto</SelectItem>
          {projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
        </SelectContent></Select></div>
        <div className="space-y-2"><Label htmlFor="dueDate">Prazo</Label><Input id="dueDate" name="dueDate" type="date" defaultValue={toDateInputValue(initial?.dueDate)} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="acceptanceCriteria">Critérios de aceite</Label><Textarea id="acceptanceCriteria" name="acceptanceCriteria" defaultValue={initial?.acceptanceCriteria ?? ""} /></div>
      <div className="space-y-2"><Label htmlFor="technicalNotes">Observações técnicas</Label><Textarea id="technicalNotes" name="technicalNotes" defaultValue={initial?.technicalNotes ?? ""} /></div>
      <Button type="submit" data-testid="demand-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
    </form>
  );
}
