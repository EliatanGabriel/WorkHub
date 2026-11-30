"use client";
import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";

type Opt = { id: string; name: string };
type Defaults = { title?: string; content?: string; categoryId?: string | null; projectId?: string | null; tags?: string[]; isFavorite?: boolean };

export function NoteForm({ action, projects, categories, defaultValues, submitLabel }: { action: (fd: FormData) => Promise<void>; projects: Opt[]; categories: Opt[]; defaultValues?: Defaults; submitLabel: string }) {
  const [categoryId, setCategoryId] = useState(defaultValues?.categoryId ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="categoryId" value={categoryId} /><input type="hidden" name="projectId" value={projectId} />
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">O conteúdo aceita Markdown. Separe as tags por vírgula.</div>
      <FormSection title="Documento" description="Título, categoria, projeto e tags.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Título" htmlFor="note-title" required className="md:col-span-2">
            <Input id="note-title" name="title" defaultValue={defaultValues?.title} placeholder="Ex.: Checklist de deploy" required />
          </FormField>
          <FormField label="Categoria" hint="Opcional; compartilhada com tarefas e eventos.">
            <Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Categoria"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Projeto" hint="Opcional.">
            <Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Tags (vírgula)" htmlFor="note-tags" className="md:col-span-2" hint="Ex.: deploy, runbook, equipe">
            <Input id="note-tags" name="tags" defaultValue={defaultValues?.tags?.join(", ") ?? ""} placeholder="deploy, runbook, equipe" />
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Conteúdo" description="Markdown com até 50.000 caracteres.">
        <FormField label="Conteúdo (Markdown)" htmlFor="note-content" hint="Use # títulos, - listas e **negrito**.">
          <Textarea id="note-content" name="content" defaultValue={defaultValues?.content ?? ""} className="min-h-[320px] font-mono text-sm" placeholder={"# Visão geral\n\nEscreva aqui o conteúdo..."} />
        </FormField>
      </FormSection>
      <FormSection title="Destaque" description="Notas favoritas ficam fáceis de encontrar.">
        <FormField label="Favoritar" htmlFor="note-favorite" hint="Marque para manter esta nota em destaque.">
          <label className="flex items-center gap-2 text-sm" htmlFor="note-favorite"><input id="note-favorite" type="checkbox" name="isFavorite" defaultChecked={defaultValues?.isFavorite} />Favoritar esta nota</label>
        </FormField>
      </FormSection>
      <FormFooter cancelHref="/knowledge">
        <Button type="submit" data-testid="note-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
