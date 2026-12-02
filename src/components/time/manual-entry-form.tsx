"use client";

import { useState } from "react";
import { Plus, ListChecks, CalendarClock, Loader2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { addManualTimeAction } from "@/modules/time/actions";

type TaskOption = { id: string; title: string };
type ProjectOption = { id: string; name: string };
type DemandOption = { id: string; title: string };

const selectClass =
  "h-9 w-full rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function todayStr() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function ManualEntryForm({
  tasks,
  projects,
  demands,
  action,
}: {
  tasks: TaskOption[];
  projects: ProjectOption[];
  demands: DemandOption[];
  action: typeof addManualTimeAction;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = e.currentTarget;
    const fd = new FormData(form);

    const date = String(fd.get("date") ?? "");
    const startTime = String(fd.get("startTime") ?? "");
    const endTime = String(fd.get("endTime") ?? "");

    // Client-side validation (server still validates authoritatively)
    if (!date || !startTime || !endTime) {
      setError("Preencha data, horário inicial e horário final.");
      return;
    }
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    if (Number.isNaN(startMin) || Number.isNaN(endMin)) {
      setError("Horários inválidos.");
      return;
    }
    if (endMin <= startMin) {
      setError("O horário final deve ser posterior ao inicial.");
      return;
    }

    setSubmitting(true);
    try {
      await action(fd);
      form.reset();
      // restore defaults after reset
      const dateInput = form.elements.namedItem("date") as HTMLInputElement | null;
      const startInput = form.elements.namedItem("startTime") as HTMLInputElement | null;
      const endInput = form.elements.namedItem("endTime") as HTMLInputElement | null;
      if (dateInput) dateInput.value = todayStr();
      if (startInput) startInput.value = "09:00";
      if (endInput) endInput.value = "10:00";
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível adicionar o apontamento. Verifique os dados.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><ListChecks className="size-4" /></span>
          <CardTitle className="text-base">Apontamento manual</CardTitle>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-5" noValidate>
          {/* Vínculos da atividade */}
          <fieldset className="space-y-3">
            <legend className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <ListChecks className="size-3.5" /> Vínculos da atividade
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Tarefa</span>
                <select name="taskId" aria-label="Tarefa" className={selectClass} defaultValue="">
                  <option value="">Sem tarefa</option>
                  {tasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Projeto</span>
                <select name="projectId" aria-label="Projeto" className={selectClass} defaultValue="">
                  <option value="">Sem projeto</option>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Demanda</span>
                <select name="demandId" aria-label="Demanda" className={selectClass} defaultValue="">
                  <option value="">Sem demanda</option>
                  {demands.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                </select>
              </label>
            </div>
          </fieldset>

          {/* Informações do apontamento */}
          <fieldset className="space-y-3">
            <legend className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <CalendarClock className="size-3.5" /> Informações do apontamento
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Data</span>
                <Input name="date" type="date" required aria-label="Data" defaultValue={todayStr()} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Hora inicial</span>
                <Input name="startTime" type="time" required aria-label="Início" defaultValue="09:00" />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-muted-foreground">Hora final</span>
                <Input name="endTime" type="time" required aria-label="Fim" defaultValue="10:00" />
              </label>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-muted-foreground">Descrição</span>
              <Input name="description" placeholder="Descreva a atividade" aria-label="Descrição" />
            </label>
          </fieldset>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" /> <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
              Adicionar
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
