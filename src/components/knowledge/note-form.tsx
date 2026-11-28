"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Opt = { id: string; name: string };
type Defaults = { title?: string; content?: string; categoryId?: string | null; projectId?: string | null; tags?: string[]; isFavorite?: boolean };

export function NoteForm({ action, projects, categories, defaultValues, submitLabel }: { action: (fd: FormData) => Promise<void>; projects: Opt[]; categories: Opt[]; defaultValues?: Defaults; submitLabel: string }) {
  const [categoryId, setCategoryId] = useState(defaultValues?.categoryId ?? "");
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="categoryId" value={categoryId} /><input type="hidden" name="projectId" value={projectId} />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2"><Label>Título</Label><Input name="title" defaultValue={defaultValues?.title} required /></div>
        <div className="space-y-2"><Label>Categoria</Label><Select value={categoryId || "__none"} onValueChange={(v) => setCategoryId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem categoria</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2"><Label>Projeto</Label><Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div>
        <div className="space-y-2 md:col-span-2"><Label>Tags (vírgula)</Label><Input name="tags" defaultValue={defaultValues?.tags?.join(", ") ?? ""} /></div>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFavorite" defaultChecked={defaultValues?.isFavorite} />Favoritar</label>
      <div className="space-y-2"><Label>Conteúdo (Markdown)</Label><Textarea name="content" defaultValue={defaultValues?.content ?? ""} className="min-h-[320px] font-mono text-sm" /></div>
      <Button type="submit" data-testid="note-submit">{submitLabel}</Button>
    </form>
  );
}
