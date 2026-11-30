"use client";
import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import { toDateTimeInputValue } from "@/lib/dates";

type Opt = { id: string; name: string };
type Defaults = { title?: string; description?: string | null; startAt?: Date; endAt?: Date | null; categoryId?: string | null; projectId?: string | null; type?: string };

export function EventForm({ action, projects, categories, defaultValues, submitLabel }: { action: (fd: FormData) => Promise<void>; projects: Opt[]; categories: Opt[]; defaultValues?: Defaults; submitLabel: string }) {
  const [type, setType] = useState(defaultValues?.type ?? "PROFISSIONAL");
  const [categoryId, setCategoryId] = useState(defaultValues?.categoryId ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="type" value={type} /><input type="hidden" name="categoryId" value={categoryId} /><input type="hidden" name="projectId" value={projectId} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">Eventos e tarefas com prazo compartilham a mesma agenda.</div>
      <FormSection title="Evento" description="Título e período em que acontece.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Título" htmlFor="event-title" required className="md:col-span-2" hint="Nome curto para identificar o evento.">
            <Input id="event-title" name="title" data-testid="event-title" defaultValue={defaultValues?.title} placeholder="Ex.: Reunião de sprint" required />
          </FormField>
          <FormField label="Início" htmlFor="event-start" required>
            <Input id="event-start" type="datetime-local" name="startAt" defaultValue={toDateTimeInputValue(defaultValues?.startAt)} required />
          </FormField>
          <FormField label="Término" htmlFor="event-end" hint="Opcional; eventos sem término ocupam apenas o horário inicial.">
            <Input id="event-end" type="datetime-local" name="endAt" defaultValue={toDateTimeInputValue(defaultValues?.endAt ?? undefined)} />
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Organização" description="Categoria, projeto e tipo.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Tipo" hint="Padrão: Profissional.">
            <Select value={type} onValueChange={(v) => setType(v ?? "PROFISSIONAL")}><SelectTrigger aria-label="Tipo"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="PROFISSIONAL">Profissional</SelectItem><SelectItem value="PESSOAL">Pessoal</SelectItem><SelectItem value="OUTRO">Outro</SelectItem></SelectContent></Select>
          </FormField>
          <FormField label="Categoria" hint="Opcional.">
            <Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Categoria"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Projeto" className="md:col-span-2" hint="Opcional.">
            <Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Descrição" description="Detalhes que aparecem no calendário.">
        <FormField label="Descrição" htmlFor="event-description" hint="Opcional, até 5000 caracteres.">
          <Textarea id="event-description" name="description" defaultValue={defaultValues?.description ?? ""} placeholder="Pauta, local ou links..." />
        </FormField>
      </FormSection>
      <FormFooter cancelHref="/calendar">
        <Button type="submit" data-testid="event-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
