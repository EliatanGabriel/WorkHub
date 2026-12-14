"use client";

import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormError, OptionalDetails, SelectField, StatusPill, usePlanningAction } from "./planning-ui";
import type { TechnologyRecord, TechnologyStatus } from "./types";

export const TECHNOLOGY_CATEGORIES = [
  "Linguagens de programação",
  "Frameworks",
  "Bibliotecas",
  "Banco de dados",
  "Hospedagem e infraestrutura",
  "Versionamento e repositórios",
  "Design e prototipação",
  "Gestão de tarefas",
  "Comunicação",
  "APIs e serviços externos",
  "Monitoramento e segurança",
  "Outras ferramentas",
] as const;

const STATUS_OPTIONS = [
  { value: "PLANNED", label: "Planejada" },
  { value: "CONFIGURED", label: "Configurada" },
  { value: "DISCARDED", label: "Descartada" },
] as const;

const STATUS_TONE: Record<TechnologyStatus, "info" | "success" | "danger"> = {
  PLANNED: "info",
  CONFIGURED: "success",
  DISCARDED: "danger",
};

type Actions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
};

export function TechnologyManager({
  projectId,
  technologies,
  actions,
}: {
  projectId: string;
  technologies: TechnologyRecord[];
  actions: Actions;
}) {
  const { pending, error, run } = usePlanningAction();

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle>Tecnologias</CardTitle>
        <CardDescription>Diga o nome e a categoria — o resto é opcional.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={(fd) => run(() => actions.create(fd), "Tecnologia adicionada")} className="space-y-3 rounded-2xl border bg-muted/30 p-3">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid items-end gap-3 md:grid-cols-[1.6fr_1fr_auto]">
            <Field label="Nome">
              <Input name="name" placeholder="Ex.: Next.js, PostgreSQL, Figma…" required />
            </Field>
            <SelectField label="Categoria" name="category" options={TECHNOLOGY_CATEGORIES.map((value) => ({ value, label: value }))} defaultValue={TECHNOLOGY_CATEGORIES[1]} />
            <Button type="submit" size="sm" disabled={pending}>
              <Plus className="size-4" /> Adicionar tecnologia
            </Button>
          </div>
          <OptionalDetails label="Finalidade, link e observações (opcional)">
            <div className="grid gap-3 md:grid-cols-3">
              <Field label="Finalidade" optional>
                <Input name="purpose" placeholder="Para que será usada?" />
              </Field>
              <Field label="Link oficial" optional>
                <Input name="officialUrl" type="url" placeholder="https://…" />
              </Field>
              <SelectField label="Status" name="status" options={STATUS_OPTIONS} defaultValue="PLANNED" optional />
            </div>
            <Field label="Observações" optional>
              <Input name="notes" placeholder="Notas internas" />
            </Field>
          </OptionalDetails>
        </form>

        <FormError message={error} />

        {technologies.length === 0 ? (
          <EmptyState
            icon="folder"
            title="Nenhuma tecnologia ainda"
            description="Adicione só o nome — por exemplo, “Next.js” — e complete depois se quiser."
          />
        ) : (
          <div className="space-y-2.5">
            {technologies.map((tech) => {
              const hasDetails = Boolean(tech.purpose || tech.officialUrl || tech.notes);
              return (
                <form
                  key={tech.id}
                  action={(fd) => run(() => actions.update(tech.id, fd), "Tecnologia atualizada")}
                  className="space-y-2 rounded-xl border p-3"
                >
                  <input type="hidden" name="projectId" value={projectId} />
                  <div className="flex flex-wrap items-center gap-2">
                    <Input name="name" defaultValue={tech.name} aria-label={`Nome ${tech.name}`} className="min-w-40 flex-1" />
                    <select name="category" defaultValue={tech.category} aria-label={`Categoria ${tech.name}`} className="h-8 w-48 max-w-full rounded-lg border border-input bg-background px-2 text-xs">
                      {TECHNOLOGY_CATEGORIES.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </select>
                    <select name="status" defaultValue={tech.status} aria-label={`Status ${tech.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>{option.label}</option>
                      ))}
                    </select>
                    <StatusPill label={tech.status === "CONFIGURED" ? "Configurada" : tech.status === "DISCARDED" ? "Descartada" : "Planejada"} tone={STATUS_TONE[tech.status]} />
                    <div className="ml-auto flex items-center gap-1">
                      <Button type="submit" size="sm" variant="secondary" disabled={pending}>Salvar</Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={pending}
                        aria-label={`Excluir ${tech.name}`}
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          if (window.confirm(`Excluir a tecnologia "${tech.name}"?`)) {
                            run(() => actions.remove(tech.id, projectId), "Tecnologia excluída");
                          }
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <OptionalDetails label={hasDetails ? "Finalidade, link e observações" : "Adicionar finalidade, link ou nota (opcional)"} defaultOpen={hasDetails}>
                    <div className="grid gap-3 md:grid-cols-3">
                      <Field label="Finalidade" optional>
                        <Input name="purpose" defaultValue={tech.purpose ?? ""} placeholder="Para que será usada?" aria-label={`Finalidade ${tech.name}`} className="h-8 text-xs" />
                      </Field>
                      <Field label="Link oficial" optional>
                        <Input name="officialUrl" type="url" defaultValue={tech.officialUrl ?? ""} placeholder="https://…" aria-label={`Link oficial ${tech.name}`} className="h-8 text-xs" />
                      </Field>
                      <Field label="Observações" optional>
                        <Input name="notes" defaultValue={tech.notes ?? ""} placeholder="Notas internas" aria-label={`Observações ${tech.name}`} className="h-8 text-xs" />
                      </Field>
                    </div>
                    {tech.officialUrl ? (
                      <Link href={tech.officialUrl} target="_blank" rel="noreferrer" className="block truncate text-[11px] text-primary hover:underline">
                        {tech.officialUrl}
                      </Link>
                    ) : null}
                  </OptionalDetails>
                </form>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
