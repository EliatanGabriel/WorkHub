"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/ui/empty-state";
import { Field, FormError, OptionalDetails, SelectField, StatusPill, usePlanningAction } from "./planning-ui";
import type { DocumentRecord } from "./types";

export const DOCUMENT_CATEGORIES = [
  "Documentação técnica",
  "Requisitos funcionais",
  "Requisitos não funcionais",
  "Regras de negócio",
  "Arquitetura",
  "APIs",
  "Segurança",
  "Decisões técnicas",
  "Anotações gerais",
] as const;

type Actions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
};

export function DocumentManager({ projectId, documents, actions }: { projectId: string; documents: DocumentRecord[]; actions: Actions }) {
  const { pending, error, run } = usePlanningAction();

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle>Documentação</CardTitle>
        <CardDescription>Crie pelo título e escreva depois, em tópicos curtos.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={(fd) => run(() => actions.create(fd), "Documento criado")} className="space-y-3 rounded-2xl border bg-muted/30 p-3">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid items-end gap-3 md:grid-cols-[1.6fr_1fr_auto]">
            <Field label="Título">
              <Input name="title" placeholder="Ex.: Especificação da API" required />
            </Field>
            <SelectField label="Categoria" name="category" options={DOCUMENT_CATEGORIES.map((value) => ({ value, label: value }))} defaultValue={DOCUMENT_CATEGORIES[0]} />
            <Button type="submit" size="sm" disabled={pending}>
              <Plus className="size-4" /> Criar documento
            </Button>
          </div>
          <OptionalDetails label="Escrever conteúdo agora (opcional)">
            <Textarea name="content" rows={3} placeholder={"Escreva em tópicos curtos:\n- Objetivo\n- Regras\n- Observações"} />
          </OptionalDetails>
        </form>
        <FormError message={error} />
        {documents.length === 0 ? (
          <EmptyState icon="empty" title="Nenhum documento ainda" description="Comece com um título — o conteúdo pode vir depois." />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {documents.map((document) => (
              <form key={document.id} action={(fd) => run(() => actions.update(document.id, fd), "Documento atualizado")} className="space-y-2 rounded-xl border p-3">
                <input type="hidden" name="projectId" value={projectId} />
                <div className="flex flex-wrap items-center gap-2">
                  <Input name="title" defaultValue={document.title} aria-label={`Título ${document.title}`} className="min-w-36 flex-1" />
                  <select name="category" defaultValue={document.category} aria-label={`Categoria ${document.title}`} className="h-8 w-44 max-w-full rounded-lg border border-input bg-background px-2 text-xs">
                    {DOCUMENT_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                  </select>
                  <div className="ml-auto flex items-center gap-1">
                    <Button type="submit" size="sm" variant="secondary" disabled={pending}>Salvar</Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={pending}
                      aria-label={`Excluir documento ${document.title}`}
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        if (window.confirm(`Excluir o documento "${document.title}"?`)) {
                          run(() => actions.remove(document.id, projectId), "Documento excluído");
                        }
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                <OptionalDetails label={document.content ? "Conteúdo do documento" : "Escrever conteúdo (opcional)"} defaultOpen={Boolean(document.content)}>
                  <Textarea name="content" defaultValue={document.content ?? ""} rows={4} placeholder="Escreva em tópicos curtos…" aria-label={`Conteúdo ${document.title}`} />
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <StatusPill label={document.category} />
                    <span>Atualizado em {formatDate(document.updatedAt)}</span>
                  </div>
                </OptionalDetails>
              </form>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function formatDate(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("pt-BR");
}
