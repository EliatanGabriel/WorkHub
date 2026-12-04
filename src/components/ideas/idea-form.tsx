"use client";

import { useTransition, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import type { ProjectIdeaPriority, ProjectIdeaStatus } from "@/lib/db/schema";

type Opt = { id: string; name: string };
type Defaults = {
  title?: string;
  content?: string;
  projectId?: string | null;
  status?: ProjectIdeaStatus;
  priority?: ProjectIdeaPriority;
  tags?: string[];
  isFavorite?: boolean;
};

const STATUS_OPTIONS: { value: ProjectIdeaStatus; label: string }[] = [
  { value: "NOVA", label: "Nova" },
  { value: "EM_ANALISE", label: "Em análise" },
  { value: "APROVADA", label: "Aprovada" },
  { value: "DESCARTADA", label: "Descartada" },
];

const PRIORITY_OPTIONS: { value: ProjectIdeaPriority; label: string }[] = [
  { value: "BAIXA", label: "Baixa" },
  { value: "MEDIA", label: "Média" },
  { value: "ALTA", label: "Alta" },
];

export function IdeaForm({
  action,
  projects,
  defaultValues,
  submitLabel,
  cancelHref = "/ideas",
}: {
  action: (fd: FormData) => Promise<void>;
  projects: Opt[];
  defaultValues?: Defaults;
  submitLabel: string;
  cancelHref?: string;
}) {
  const [projectId, setProjectId] = useState(defaultValues?.projectId ?? "");
  const [status, setStatus] = useState<ProjectIdeaStatus>(defaultValues?.status ?? "NOVA");
  const [priority, setPriority] = useState<ProjectIdeaPriority>(defaultValues?.priority ?? "MEDIA");
  const [pending, startTransition] = useTransition();

  return (
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <input type="hidden" name="projectId" value={projectId} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="priority" value={priority} />

      <FormSection title="Informações principais" description="Descreva a ideia e o problema que ela resolve.">
        <div className="grid gap-4">
          <FormField label="Título" htmlFor="idea-title" required>
            <Input id="idea-title" name="title" defaultValue={defaultValues?.title} placeholder="Ex.: Integração com o GitHub" required />
          </FormField>
          <FormField label="Descrição" htmlFor="idea-content" hint="Detalhe o contexto, o benefício esperado e possíveis próximos passos.">
            <Textarea id="idea-content" name="content" defaultValue={defaultValues?.content} className="min-h-[180px]" placeholder="Descreva a ideia..." />
          </FormField>
        </div>
      </FormSection>

      <FormSection title="Organização" description="Vincule a ideia a um projeto e acompanhe o andamento.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Projeto" hint="Opcional; vincule a ideia a um projeto.">
            <Select value={projectId || "__none"} onValueChange={(v) => setProjectId(v === "__none" ? "" : (v ?? ""))}>
              <SelectTrigger aria-label="Projeto"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="__none">Sem projeto</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
          <FormField label="Status" hint="Nova, em análise, aprovada ou descartada.">
            <Select value={status} onValueChange={(v) => setStatus((v ?? "NOVA") as ProjectIdeaStatus)}>
              <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>{STATUS_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
          <FormField label="Prioridade">
            <Select value={priority} onValueChange={(v) => setPriority((v ?? "MEDIA") as ProjectIdeaPriority)}>
              <SelectTrigger aria-label="Prioridade"><SelectValue /></SelectTrigger>
              <SelectContent>{PRIORITY_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
          </FormField>
          <FormField label="Tags (vírgula)" htmlFor="idea-tags" hint="Ex.: ux, backend, melhoria. Facilita a pesquisa.">
            <Input id="idea-tags" name="tags" defaultValue={defaultValues?.tags?.join(", ") ?? ""} placeholder="ux, backend, melhoria" />
          </FormField>
          <div className="md:col-span-2">
            <label className="flex items-center gap-2 text-sm" htmlFor="idea-favorite"><input id="idea-favorite" type="checkbox" name="isFavorite" defaultChecked={defaultValues?.isFavorite} className="size-4 rounded border-border" /> Favoritar esta ideia</label>
          </div>
        </div>
      </FormSection>

      <FormFooter cancelHref={cancelHref}>
        <Button type="submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
