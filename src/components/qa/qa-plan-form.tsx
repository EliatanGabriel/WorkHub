"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type PlanDefaults = { projectId?: string; name?: string; status?: string; description?: string | null; objective?: string | null; scope?: string | null; preconditions?: string | null };
type Props = { action: (fd: FormData) => Promise<void>; projects: { id: string; name: string }[]; defaultValues?: PlanDefaults; submitLabel: string };

export function QaPlanForm({ action, projects, defaultValues, submitLabel }: Props) {
  const [status, setStatus] = useState(defaultValues?.status ?? "RASCUNHO");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? projects[0]?.id ?? "");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2"><Label>Nome</Label><Input name="name" defaultValue={defaultValues?.name} required  data-testid="qa-name" /></div>
        <div className="space-y-2"><Label>Projeto</Label>
          <Select value={projectId} onValueChange={(v) => setProjectId(v ?? "")}><SelectTrigger><SelectValue placeholder="Projeto" /></SelectTrigger><SelectContent>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
        </div>
      </div>
      <div className="space-y-2"><Label>Status</Label>
        <Select value={status} onValueChange={(v) => setStatus(v ?? "RASCUNHO")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="RASCUNHO">Rascunho</SelectItem><SelectItem value="ATIVO">Ativo</SelectItem><SelectItem value="CONCLUIDO">Concluído</SelectItem><SelectItem value="ARQUIVADO">Arquivado</SelectItem></SelectContent></Select>
      </div>
      <div className="space-y-2"><Label>Descrição</Label><Textarea name="description" defaultValue={defaultValues?.description ?? ""} /></div>
      <div className="space-y-2"><Label>Objetivo</Label><Textarea name="objective" defaultValue={defaultValues?.objective ?? ""} /></div>
      <div className="space-y-2"><Label>Escopo</Label><Textarea name="scope" defaultValue={defaultValues?.scope ?? ""} /></div>
      <div className="space-y-2"><Label>Pré-condições gerais</Label><Textarea name="preconditions" defaultValue={defaultValues?.preconditions ?? ""} /></div>
      <Button type="submit" data-testid="qa-submit">{submitLabel}</Button>
    </form>
  );
}
