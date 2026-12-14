"use client";

import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormError, SelectField, StatusPill, usePlanningAction } from "./planning-ui";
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
    <Card>
      <CardHeader>
        <CardTitle>Tecnologias e ferramentas</CardTitle>
        <CardDescription> cadastre linguagens, frameworks, serviços e ferramentas por categoria.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form action={(fd) => run(() => actions.create(fd), "Tecnologia adicionada")} className="grid gap-3 rounded-lg border bg-muted/20 p-3 md:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="projectId" value={projectId} />
          <Field label="Nome">
            <Input name="name" placeholder="Ex.: Next.js" required />
          </Field>
          <SelectField label="Categoria" name="category" options={TECHNOLOGY_CATEGORIES.map((value) => ({ value, label: value }))} defaultValue={TECHNOLOGY_CATEGORIES[0]} />
          <SelectField label="Status" name="status" options={STATUS_OPTIONS} defaultValue="PLANNED" />
          <Field label="Link oficial">
            <Input name="officialUrl" type="url" placeholder="https://..." />
          </Field>
          <Field label="Finalidade no projeto" className="lg:col-span-2">
            <Input name="purpose" placeholder="Para que será usada?" />
          </Field>
          <Field label="Observações" className="lg:col-span-2">
            <Input name="notes" placeholder="Notas internas" />
          </Field>
          <div className="flex items-end lg:col-span-4">
            <Button type="submit" size="sm" disabled={pending}>
              <Plus className="size-4" /> Adicionar tecnologia
            </Button>
          </div>
        </form>

        <FormError message={error} />

        {technologies.length === 0 ? (
          <EmptyState
            icon="folder"
            title="Nenhuma tecnologia cadastrada"
            description="Liste as tecnologias e serviços previstos para este projeto."
          />
        ) : (
          <div className="space-y-3">
            {technologies.map((tech) => (
              <form
                key={tech.id}
                action={(fd) => run(() => actions.update(tech.id, fd), "Tecnologia atualizada")}
                className="grid gap-2 rounded-lg border p-3 md:grid-cols-[1.1fr_1.4fr_1fr_1fr_auto] md:items-center"
              >
                <input type="hidden" name="projectId" value={projectId} />
                <Input name="name" defaultValue={tech.name} aria-label={`Nome ${tech.name}`} />
                <div className="flex items-center gap-2">
                  <select name="category" defaultValue={tech.category} aria-label={`Categoria ${tech.name}`} className="h-8 min-w-0 flex-1 rounded-lg border border-input bg-background px-2 text-xs">
                    {TECHNOLOGY_CATEGORIES.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <select name="status" defaultValue={tech.status} aria-label={`Status ${tech.name}`} className="h-8 rounded-lg border border-input bg-background px-2 text-xs">
                    {STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                  <StatusPill label={tech.status === "CONFIGURED" ? "Configurada" : tech.status === "DISCARDED" ? "Descartada" : "Planejada"} tone={STATUS_TONE[tech.status]} />
                </div>
                <div className="min-w-0 space-y-1">
                  <Input name="purpose" defaultValue={tech.purpose ?? ""} placeholder="Finalidade" aria-label={`Finalidade ${tech.name}`} className="h-7 text-xs" />
                  {tech.officialUrl ? (
                    <Link href={tech.officialUrl} target="_blank" rel="noreferrer" className="block truncate text-[11px] text-primary hover:underline">
                      {tech.officialUrl}
                    </Link>
                  ) : null}
                </div>
                <div className="flex items-center gap-1">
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
                {tech.notes ? <p className="text-[11px] text-muted-foreground md:col-span-5">{tech.notes}</p> : null}
              </form>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
