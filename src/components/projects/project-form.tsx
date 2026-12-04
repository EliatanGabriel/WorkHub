"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import { toDateInputValue } from "@/lib/dates";

type ProjectData = {
  id?: string;
  name?: string;
  description?: string | null;
  identifier?: string;
  category?: string | null;
  status?: string;
  technologies?: string[] | null;
  link1?: string | null;
  link2?: string | null;
  link3?: string | null;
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
    <form action={(fd) => startTransition(() => action(fd))} className="space-y-5">
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-muted-foreground">O identificador é usado para localizar o projeto e deve ser único.</div>
      <FormSection title="Básico" description="Nome, sigla e descrição do projeto.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Nome" htmlFor="name" required>
            <Input id="name" name="name" data-testid="project-name" defaultValue={initial?.name} placeholder="Ex.: WorkHub" required />
          </FormField>
          <FormField label="Identificador" htmlFor="identifier" required hint="A-Z, 0-9, _ ou -. Deve ser único.">
            <Input id="identifier" name="identifier" defaultValue={initial?.identifier} required placeholder="EX: WH" />
          </FormField>
        </div>
        <FormField label="Descrição" htmlFor="description" hint="Opcional, até 2000 caracteres.">
          <Textarea id="description" name="description" defaultValue={initial?.description ?? ""} placeholder="Para que serve este projeto?" />
        </FormField>
      </FormSection>
      <FormSection title="Contexto" description="Categoria, status e tecnologias.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Categoria" htmlFor="category" hint="Texto livre, ex.: Produto.">
            <Input id="category" name="category" defaultValue={initial?.category ?? ""} placeholder="Produto" />
          </FormField>
          <FormField label="Status" hint="Padrão: Ativo.">
            <Select name="status" defaultValue={initial?.status ?? "active"}>
              <SelectTrigger aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="not_started">Não iniciado</SelectItem>
                <SelectItem value="active">Em andamento</SelectItem>
                <SelectItem value="paused">Pausado</SelectItem>
                <SelectItem value="completed">Concluído</SelectItem>
                <SelectItem value="archived">Arquivado</SelectItem>
              </SelectContent>
            </Select>
          </FormField>
        </div>
        <FormField label="Tecnologias (vírgula)" htmlFor="technologies" hint="Ex.: next, drizzle, libsql">
          <Input id="technologies" name="technologies" defaultValue={initial?.technologies?.join(", ") ?? ""} placeholder="next, drizzle, libsql" />
        </FormField>
      </FormSection>
      <FormSection title="Links" description="Adicione até três links relacionados ao projeto.">
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Link 1" htmlFor="link1" hint="URL completa.">
            <Input id="link1" name="link1" defaultValue={initial?.link1 ?? ""} placeholder="https://..." />
          </FormField>
          <FormField label="Link 2" htmlFor="link2" hint="URL completa.">
            <Input id="link2" name="link2" defaultValue={initial?.link2 ?? ""} placeholder="https://..." />
          </FormField>
          <FormField label="Link 3" htmlFor="link3" hint="URL completa.">
            <Input id="link3" name="link3" defaultValue={initial?.link3 ?? ""} placeholder="https://..." />
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Período" description="Datas de início e conclusão são opcionais.">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Início" htmlFor="startDate">
            <Input id="startDate" name="startDate" type="date" defaultValue={toDateInputValue(initial?.startDate)} />
          </FormField>
          <FormField label="Conclusão" htmlFor="endDate">
            <Input id="endDate" name="endDate" type="date" defaultValue={toDateInputValue(initial?.endDate)} />
          </FormField>
        </div>
      </FormSection>
      <FormSection title="Observações" description="Notas internas sobre o projeto.">
        <FormField label="Observações" htmlFor="notes" hint="Opcional, até 5000 caracteres.">
          <Textarea id="notes" name="notes" defaultValue={initial?.notes ?? ""} placeholder="Contexto adicional, decisões e links..." />
        </FormField>
      </FormSection>
      <FormFooter cancelHref="/projects">
        <Button type="submit" data-testid="project-submit" disabled={pending}>{pending ? "Salvando..." : submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
