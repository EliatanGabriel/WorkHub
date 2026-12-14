"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete";
import { toDateInputValue } from "@/lib/dates";

type Milestone = {
  id: string;
  name: string;
  goal: string | null;
  kind: string;
  status: string;
  startDate: Date | null;
  endDate: Date | null;
};

export function MilestoneManager({ projectId, milestones, createAction, updateAction, deleteAction }: {
  projectId: string;
  milestones: Milestone[];
  createAction: (fd: FormData) => Promise<void>;
  updateAction: (id: string, fd: FormData) => Promise<void>;
  deleteAction: (id: string, projectId: string) => Promise<void>;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(task: () => Promise<void>) {
    setError(null);
    startTransition(async () => {
      try { await task(); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível salvar o milestone."); }
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Milestones e sprints</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <form action={(fd) => run(() => createAction(fd))} className="grid gap-2 md:grid-cols-2">
          <input type="hidden" name="projectId" value={projectId} />
          <Input name="name" placeholder="Nome do milestone" required aria-label="Nome do milestone" />
          <Input name="goal" placeholder="Objetivo" aria-label="Objetivo do milestone" />
          <select name="kind" defaultValue="MILESTONE" aria-label="Tipo de milestone" className="h-9 rounded-md border bg-background px-3 text-sm">
            <option value="MILESTONE">Milestone</option><option value="SPRINT">Sprint</option>
          </select>
          <select name="status" defaultValue="PLANEJADA" aria-label="Status do milestone" className="h-9 rounded-md border bg-background px-3 text-sm">
            <option value="PLANEJADA">Planejada</option><option value="ATIVA">Ativa</option><option value="CONCLUIDA">Concluída</option><option value="CANCELADA">Cancelada</option>
          </select>
          <Input name="startDate" type="date" aria-label="Início do milestone" />
          <Input name="endDate" type="date" aria-label="Fim do milestone" />
          <Button type="submit" size="sm" disabled={pending}>Adicionar milestone</Button>
        </form>
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <div className="space-y-2">
          {milestones.map((m) => (
            <form key={m.id} action={(fd) => run(() => updateAction(m.id, fd))} className="grid gap-2 md:grid-cols-[1fr_1fr_130px_130px_130px_130px_auto_auto] items-center rounded-md border p-2">
              <input type="hidden" name="projectId" value={projectId} />
              <Input name="name" defaultValue={m.name} aria-label={`Nome ${m.name}`} />
              <Input name="goal" defaultValue={m.goal ?? ""} aria-label={`Objetivo ${m.name}`} />
              <select name="kind" defaultValue={m.kind} aria-label={`Tipo ${m.name}`} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="MILESTONE">Milestone</option><option value="SPRINT">Sprint</option></select>
              <select name="status" defaultValue={m.status} aria-label={`Status ${m.name}`} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="PLANEJADA">Planejada</option><option value="ATIVA">Ativa</option><option value="CONCLUIDA">Concluída</option><option value="CANCELADA">Cancelada</option></select>
              <Input name="startDate" type="date" defaultValue={toDateInputValue(m.startDate)} aria-label={`Início ${m.name}`} />
              <Input name="endDate" type="date" defaultValue={toDateInputValue(m.endDate)} aria-label={`Fim ${m.name}`} />
              <Button type="submit" size="sm" variant="secondary" disabled={pending}>Salvar</Button>
              <ConfirmDeleteButton title="Remover milestone?" itemLabel={m.name} confirmLabel="Remover" variant="ghost" size="sm" disabled={pending} onConfirm={() => run(() => deleteAction(m.id, projectId))}>Remover</ConfirmDeleteButton>
            </form>
          ))}
          {milestones.length === 0 && <p className="text-xs text-muted-foreground">Nenhum milestone cadastrado.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
