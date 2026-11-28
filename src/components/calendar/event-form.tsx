"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toDateTimeInputValue } from "@/lib/dates";

type Opt = { id: string; name: string };
type Defaults = { title?: string; description?: string | null; startAt?: Date; endAt?: Date | null; categoryId?: string | null; projectId?: string | null; type?: string };

export function EventForm({ action, projects, categories, defaultValues, submitLabel }: { action: (fd: FormData) => Promise<void>; projects: Opt[]; categories: Opt[]; defaultValues?: Defaults; submitLabel: string }) {
  const [type, setType] = useState(defaultValues?.type ?? "PROFISSIONAL");
  const [categoryId, setCategoryId] = useState(defaultValues?.categoryId ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="type" value={type} /><input type="hidden" name="categoryId" value={categoryId} /><input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2"><Label>Título</Label><Input name="title" data-testid="event-title" defaultValue={defaultValues?.title} required /></div>
        <div className="space-y-2"><Label>Início</Label><Input type="datetime-local" name="startAt" defaultValue={toDateTimeInputValue(defaultValues?.startAt)} required /></div>
        <div className="space-y-2"><Label>Término</Label><Input type="datetime-local" name="endAt" defaultValue={toDateTimeInputValue(defaultValues?.endAt ?? undefined)} /></div>
        <div className="space-y-2"><Label>Tipo</Label><Select value={type} onValueChange={(v) => setType(v ?? "PROFISSIONAL")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PROFISSIONAL">Profissional</SelectItem><SelectItem value="PESSOAL">Pessoal</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select></div>
        <div className="space-y-2"><Label>Categoria</Label><Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2 md:col-span-2"><Label>Projeto</Label><Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
      </div>
      <div className="space-y-2"><Label>Descrição</Label><Textarea name="description" defaultValue={defaultValues?.description ?? ""} /></div>
      <Button type="submit" data-testid="event-submit">{submitLabel}</Button>
    </form>
  );
}
