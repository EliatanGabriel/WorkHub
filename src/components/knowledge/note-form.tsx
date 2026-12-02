"use client";

import { useTransition, useState } from "react";
import { Eye, Pencil, Bold, Italic, Code, Link2, List, ListOrdered, Heading2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import { Markdown } from "@/components/knowledge/markdown";
import { cn } from "@/lib/utils";

type Opt = { id: string; name: string };
type Defaults = { title?: string; content?: string; categoryId?: string | null; projectId?: string | null; tags?: string[]; isFavorite?: boolean };

export function NoteForm({ action, projects, categories, defaultValues, submitLabel }: { action: (fd: FormData) => Promise<void>; projects: Opt[]; categories: Opt[]; defaultValues?: Defaults; submitLabel: string }) {
  const [categoryId, setCategoryId] = useState(defaultValues?.categoryId ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  const [content, setContent] = useState(defaultValues?.content ?? "");
  const [preview, setPreview] = useState(false);
  const [pending, startTransition] = useTransition();

  function insert(before: string, after = "") {
    // simple markdown insertion at end (keeps controlled component intact)
    setContent((c) => `${c}${c.endsWith("\n") || c === "" ? "" : "\n"}${before}${after}`);
  }

  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="projectId" value={projectId} />

      {/* Informações principais */}
      <FormSection title="Informações principais" description="Título e conteúdo da nota.">
        <div className="grid gap-4">
          <FormField label="Título" htmlFor="note-title" required>
            <Input id="note-title" name="title" defaultValue={defaultValues?.title} placeholder="Ex.: Checklist de deploy" required />
          </FormField>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-medium">Conteúdo <span className="text-xs text-muted-foreground">(Markdown · até 50.000 caracteres)</span></span>
              <div className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5" role="tablist" aria-label="Modo">
                <button type="button" onClick={() => setPreview(false)} className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors", !preview ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")} aria-pressed={!preview}><Pencil className="size-3.5" /> Editar</button>
                <button type="button" onClick={() => setPreview(true)} className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors", preview ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")} aria-pressed={preview}><Eye className="size-3.5" /> Visualizar</button>
              </div>
            </div>

            {!preview && (
              <div className="flex flex-wrap items-center gap-1 rounded-t-lg border border-b-0 border-border/60 bg-muted/30 p-1">
                <Tb onClick={() => insert("# ")} title="Título" icon={<Heading2 className="size-3.5" />} />
                <Tb onClick={() => insert("**", "**")} title="Negrito" icon={<Bold className="size-3.5" />} />
                <Tb onClick={() => insert("*", "*")} title="Itálico" icon={<Italic className="size-3.5" />} />
                <Tb onClick={() => insert("`", "`")} title="Código" icon={<Code className="size-3.5" />} />
                <Tb onClick={() => insert("[texto](https://)")} title="Link" icon={<Link2 className="size-3.5" />} />
                <Tb onClick={() => insert("- ")} title="Lista" icon={<List className="size-3.5" />} />
                <Tb onClick={() => insert("1. ")} title="Lista numerada" icon={<ListOrdered className="size-3.5" />} />
                <Tb onClick={() => insert("```\n", "\n```")} title="Bloco de código" icon={<Code className="size-3.5" />} />
              </div>
            )}

            <input type="hidden" name="content" value={content} />
            {preview ? (
              <div className="min-h-[320px] rounded-lg border border-border/60 bg-card p-4"><Markdown content={content} /></div>
            ) : (
              <Textarea
                id="note-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="min-h-[320px] rounded-t-none font-mono text-sm"
                placeholder={"# Visão geral\n\nEscreva aqui o conteúdo..."}
              />
            )}
            <p className="text-xs text-muted-foreground">Use # títulos, - listas, **negrito**, `código`, tabelas e [links](https://).</p>
          </div>
        </div>
      </FormSection>

      {/* Organização */}
      <FormSection title="Organização" description="Categoria, projeto, tags e destaque.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Categoria" hint="Opcional; compartilhada com tarefas e eventos.">
            <Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Categoria"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Projeto" hint="Opcional; vincule a um projeto.">
            <Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
          </FormField>
          <FormField label="Tags (vírgula)" htmlFor="note-tags" className="md:col-span-2" hint="Ex.: deploy, runbook, equipe. Facilita pesquisa.">
            <Input id="note-tags" name="tags" defaultValue={defaultValues?.tags?.join(", ") ?? ""} placeholder="deploy, runbook, equipe" />
          </FormField>
          <div className="md:col-span-2">
            <label className="flex items-center gap-2 text-sm" htmlFor="note-favorite"><input id="note-favorite" type="checkbox" name="isFavorite" defaultChecked={defaultValues?.isFavorite} className="size-4 rounded border-border" /> Favoritar esta nota</label>
          </div>
        </div>
      </FormSection>

      <FormFooter cancelHref="/knowledge">
        <Button type="submit" data-testid="note-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}

function Tb({ onClick, title, icon }: { onClick: () => void; title: string; icon: React.ReactNode }) {
  return <button type="button" title={title} aria-label={title} onClick={onClick} className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">{icon}</button>;
}
