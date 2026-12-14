"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/empty-state";
import { dateInputValue, Field, FormError, LongField, usePlanningAction } from "./planning-ui";
import type { AdrRecord } from "./types";

type Actions = {
  create: (formData: FormData) => Promise<void>;
  update: (id: string, formData: FormData) => Promise<void>;
  remove: (id: string, projectId: string) => Promise<void>;
};

export function AdrManager({ projectId, adrs, actions }: { projectId: string; adrs: AdrRecord[]; actions: Actions }) {
  const { pending, error, run } = usePlanningAction();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Decisões técnicas (ADR)</CardTitle>
        <CardDescription>Registre decisões importantes, contexto, alternativas e consequências.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <form action={(fd) => run(() => actions.create(fd), "ADR registrado")} className="grid gap-3 rounded-lg border bg-muted/20 p-3 md:grid-cols-2">
          <input type="hidden" name="projectId" value={projectId} />
          <Field label="Título da decisão" className="md:col-span-2">
            <Input name="title" placeholder="Ex.: Adotar Next.js no frontend" required />
          </Field>
          <Field label="Data da decisão">
            <Input name="decisionDate" type="date" />
          </Field>
          <div className="hidden md:block" />
          <LongField label="Contexto" name="context" rows={3} placeholder="Qual era a situação?" />
          <LongField label="Decisão adotada" name="decision" rows={3} placeholder="O que foi decidido?" />
          <LongField label="Alternativas consideradas" name="alternatives" rows={3} placeholder="Outras opções avaliadas" />
          <LongField label="Justificativa" name="rationale" rows={3} placeholder="Por que essa decisão?" />
          <LongField label="Consequências" name="consequences" rows={3} className="md:col-span-2" placeholder="Impactos positivos e negativos" />
          <div className="flex items-end md:col-span-2">
            <Button type="submit" size="sm" disabled={pending}>
              <Plus className="size-4" /> Registrar decisão
            </Button>
          </div>
        </form>
        <FormError message={error} />
        {adrs.length === 0 ? (
          <EmptyState icon="empty" title="Nenhuma decisão registrada" description="Documente decisões técnicas para preservar o contexto no futuro." />
        ) : (
          <div className="space-y-3">
            {adrs.map((adr) => (
              <form key={adr.id} action={(fd) => run(() => actions.update(adr.id, fd), "ADR atualizado")} className="space-y-3 rounded-lg border p-3">
                <input type="hidden" name="projectId" value={projectId} />
                <div className="grid gap-2 md:grid-cols-[1fr_150px_auto_auto] md:items-center">
                  <Input name="title" defaultValue={adr.title} aria-label={`Título ADR ${adr.title}`} />
                  <Input name="decisionDate" type="date" defaultValue={dateInputValue(adr.decisionDate)} aria-label={`Data ADR ${adr.title}`} className="text-xs" />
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
                <div className="grid gap-2 lg:grid-cols-2">
                  <LongField label="Contexto" name="context" defaultValue={adr.context} rows={2} />
                  <LongField label="Decisão adotada" name="decision" defaultValue={adr.decision} rows={2} />
                  <LongField label="Alternativas" name="alternatives" defaultValue={adr.alternatives} rows={2} />
                  <LongField label="Justificativa" name="rationale" defaultValue={adr.rationale} rows={2} />
                  <LongField label="Consequências" name="consequences" defaultValue={adr.consequences} rows={2} className="lg:col-span-2" />
                </div>
              </form>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
