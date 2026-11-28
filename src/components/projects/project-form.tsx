"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toDateInputValue } from "@/lib/dates";

type ProjectData = {
  id?: string;
  name?: string;
  description?: string | null;
  identifier?: string;
  category?: string | null;
  status?: string;
  technologies?: string[] | null;
  repositoryUrl?: string | null;
  startDate?: Date | null;
  endDate?: Date | null;
  notes?: string | null;
};

export function ProjectForm({
  action,
  initial,
  submitLabel,
}: {
  action: (formData: FormData) => Promise<void>;
  initial?: ProjectData;
  submitLabel: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="name">Nome</Label><Input id="name" name="name" data-testid="project-name" defaultValue={initial?.name} required /></div>
        <div className="space-y-2"><Label htmlFor="identifier">Identificador</Label><Input id="identifier" name="identifier" defaultValue={initial?.identifier} required placeholder="EX: WH" /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="description">Descrição</Label><Textarea id="description" name="description" defaultValue={initial?.description ?? ""} /></div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2"><Label htmlFor="category">Categoria</Label><Input id="category" name="category" defaultValue={initial?.category ?? ""} /></div>
        <div className="space-y-2">
          <Label>Status</Label>
          <Select name="status" defaultValue={initial?.status ?? "active"}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Ativo</SelectItem>
              <SelectItem value="paused">Pausado</SelectItem>
              <SelectItem value="completed">Concluído</SelectItem>
              <SelectItem value="archived">Arquivado</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2"><Label htmlFor="repositoryUrl">Repositório</Label><Input id="repositoryUrl" name="repositoryUrl" defaultValue={initial?.repositoryUrl ?? ""} placeholder="https://..." /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="technologies">Tecnologias (vírgula)</Label><Input id="technologies" name="technologies" defaultValue={initial?.technologies?.join(", ") ?? ""} /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="startDate">Início</Label><Input id="startDate" name="startDate" type="date" defaultValue={toDateInputValue(initial?.startDate)} /></div>
        <div className="space-y-2"><Label htmlFor="endDate">Conclusão</Label><Input id="endDate" name="endDate" type="date" defaultValue={toDateInputValue(initial?.endDate)} /></div>
      </div>
      <div className="space-y-2"><Label htmlFor="notes">Observações</Label><Textarea id="notes" name="notes" defaultValue={initial?.notes ?? ""} /></div>
      <Button type="submit" data-testid="project-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
    </form>
  );
}
