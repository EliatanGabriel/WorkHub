"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { dateInputValue, Field, FormError, LongField, OptionalDetails, usePlanningAction } from "./planning-ui";
import type { AdrRecord } from "./types";

type Actions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
};

export function AdrManager({ projectId, adrs, actions }: { projectId: string; adrs: AdrRecord[]; actions: Actions }) {
  const { pending, error, run } = usePlanningAction();

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle>Decisões (ADR)</CardTitle>
        <CardDescription>Registre a decisão em uma frase. O contexto vem depois, se precisar.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={(fd) => run(() => actions.create(fd), "ADR registrado")} className="space-y-3 rounded-2xl border bg-muted/30 p-3">
          <input type="hidden" name="projectId" value={projectId} />
          <div className="grid items-end gap-3 md:grid-cols-[1.7fr_170px_auto]">
            <Field label="Qual foi a decisão?">
              <Input name="title" placeholder="Ex.: Adotar Next.js no frontend" required />
            </Field>
            <Field label="Data" optional>
              <Input name="decisionDate" type="date" />
            </Field>
            <Button type="submit" size="sm" disabled={pending}>
              <Plus className="size-4" /> Registrar decisão
            </Button>
          </div>
          <OptionalDetails label="Contexto, alternativas e consequências (opcional)">
            <div className="grid gap-3 md:grid-cols-2">
              <LongField label="Contexto" name="context" rows={2} placeholder="Qual era a situação?" optional />
              <LongField label="Decisão adotada" name="decision" rows={2} placeholder="O que foi decidido?" optional />
              <LongField label="Alternativas consideradas" name="alternatives" rows={2} placeholder="Outras opções avaliadas" optional />
              <LongField label="Justificativa" name="rationale" rows={2} placeholder="Por que essa decisão?" optional />
              <LongField label="Consequências" name="consequences" rows={2} placeholder="Impactos positivos e negativos" optional className="md:col-span-2" />
            </div>
          </OptionalDetails>
        </form>
        <FormError message={error} />
        {adrs.length === 0 ? (
          <EmptyState icon="empty" title="Nenhuma decisão registrada" description="Anote a decisão em uma frase — o restante pode ficar em branco." />
        ) : (
          <div className="space-y-2.5">
            {adrs.map((adr) => {
              const hasDetails = Boolean(adr.context || adr.decision || adr.alternatives || adr.rationale || adr.consequences);
              return (
                <form key={adr.id} action={(fd) => run(() => actions.update(adr.id, fd), "ADR atualizado")} className="space-y-2 rounded-xl border p-3">
                  <input type="hidden" name="projectId" value={projectId} />
                  <div className="flex flex-wrap items-center gap-2">
                    <Input name="title" defaultValue={adr.title} aria-label={`Título ADR ${adr.title}`} className="min-w-44 flex-1" />
                    <Input name="decisionDate" type="date" defaultValue={dateInputValue(adr.decisionDate)} aria-label={`Data ADR ${adr.title}`} className="h-8 w-40 text-xs" />
                    <div className="ml-auto flex items-center gap-1">
                      <Button type="submit" size="sm" variant="secondary" disabled={pending}>Salvar</Button>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        disabled={pending}
                        aria-label={`Excluir ADR ${adr.title}`}
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          if (window.confirm(`Excluir a decisão "${adr.title}"?`)) {
                            run(() => actions.remove(adr.id, projectId), "ADR excluído");
                          }
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                  <OptionalDetails label={hasDetails ? "Contexto, alternativas e consequências" : "Adicionar contexto ou justificativa (opcional)"} defaultOpen={hasDetails}>
                    <div className="grid gap-3 md:grid-cols-2">
                      <LongField label="Contexto" name="context" defaultValue={adr.context} rows={2} optional />
                      <LongField label="Decisão adotada" name="decision" defaultValue={adr.decision} rows={2} optional />
                      <LongField label="Alternativas" name="alternatives" defaultValue={adr.alternatives} rows={2} optional />
                      <LongField label="Justificativa" name="rationale" defaultValue={adr.rationale} rows={2} optional />
                      <LongField label="Consequências" name="consequences" defaultValue={adr.consequences} rows={2} optional className="md:col-span-2" />
                    </div>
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
