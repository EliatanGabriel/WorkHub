"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toDateInputValue } from "@/lib/dates";

type Opt = { id: string; name: string };
type Defaults = { title?: string; description?: string | null; categoryId?: string | null; type?: string; projectId?: string | null; priority?: string; status?: string; startDate?: Date | null; dueDate?: Date | null; dueTime?: string | null; estimatedMinutes?: number | null; notes?: string | null };

export function TaskForm({ action, projects, categories, defaultValues, submitLabel }: { action: (fd: FormData) => Promise<void>; projects: Opt[]; categories: Opt[]; defaultValues?: Defaults; submitLabel: string }) {
  const [type, setType] = useState(defaultValues?.type ?? "PROFISSIONAL");
  const [priority, setPriority] = useState(defaultValues?.priority ?? "MEDIA");
  const [status, setStatus] = useState(defaultValues?.status ?? "A_FAZER");
  const [categoryId, setCategoryId] = useState(defaultValues?.categoryId ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="type" value={type} /><input type="hidden" name="priority" value={priority} /><input type="hidden" name="status" value={status} /><input type="hidden" name="categoryId" value={categoryId} /><input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2"><Label>Título</Label><Input name="title" defaultValue={defaultValues?.title} required /></div>
        <div className="space-y-2"><Label>Categoria</Label><Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Tipo</Label><Select value={type} onValueChange={(v) => setType(v ?? "PROFISSIONAL")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PROFISSIONAL">Profissional</SelectItem><SelectItem value="PESSOAL">Pessoal</SelectItem><SelectItem value="ACADEMICO">Acadêmico</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label>Projeto</Label><Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Prioridade</Label><Select value={priority} onValueChange={(v) => setPriority(v ?? "MEDIA")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label>Status</Label><Select value={status} onValueChange={(v) => setStatus(v ?? "A_FAZER")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="A_FAZER">A fazer</SelectItem><SelectItem value="EM_ANDAMENTO">Em andamento</SelectItem><SelectItem value="CONCLUIDA">Concluída</SelectItem><SelectItem value="CANCELADA">Cancelada</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label>Início</Label><Input type="date" name="startDate" defaultValue={toDateInputValue(defaultValues?.startDate)} /></div>
        <div className="space-y-2"><Label>Prazo</Label><Input type="date" name="dueDate" defaultValue={toDateInputValue(defaultValues?.dueDate)} /></div>
        <div className="space-y-2"><Label>Horário</Label><Input type="time" name="dueTime" defaultValue={defaultValues?.dueTime ?? ""} /></div>
        <div className="space-y-2"><Label>Estimativa (min)</Label><Input type="number" name="estimatedMinutes" min={0} defaultValue={defaultValues?.estimatedMinutes ?? ""} /></div>
      </div>
      <div className="space-y-2"><Label>Descrição</Label><Textarea name="description" defaultValue={defaultValues?.description ?? ""} /></div>
      <div className="space-y-2"><Label>Observações</Label><Textarea name="notes" defaultValue={defaultValues?.notes ?? ""} /></div>
      <Button type="submit" data-testid="task-submit">{submitLabel}</Button>
    </form>
  );
}
