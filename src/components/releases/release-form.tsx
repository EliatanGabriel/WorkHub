"use client";

import { useTransition } from "react";
import { Plus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import type { createReleaseAction, updateReleaseAction } from "@/modules/releases/actions";

type Opt = { id: string; name: string };
const selectClass = "h-9 w-full rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
export const RELEASE_STATUSES = [
  { value: "PLANNED", label: "Planejada" },
  { value: "IN_PROGRESS", label: "Em andamento" },
  { value: "RELEASED", label: "Lançada" },
  { value: "CANCELLED", label: "Cancelada" },
];

export function ReleaseForm({
  mode,
  projects,
  projectId,
  version,
  action,
  submitLabel,
  cancelHref,
}: {
  mode: "create" | "edit";
  projects: Opt[];
  projectId?: string;
  version?: { id: string; name: string; number: string | null; status: string; targetDate: string | null; description: string | null; changelog: string | null; projectId: string };
  action: typeof createReleaseAction | typeof updateReleaseAction;
  submitLabel: string;
  cancelHref: string;
}) {
  const [pending, startTransition] = useTransition();
  const bound = mode === "edit" && version ? (action as typeof updateReleaseAction).bind(null, version.id) : action;
  const targetDateStr = version?.targetDate ? version.targetDate.slice(0, 10) : "";

  return (
    <form action={(fd) => startTransition(() => (bound as (fd: FormData) => Promise<void>)(fd))} className="space-y-5">
      {/* Grupo 1 — Identificação */}
      <FormSection title="Identificação" description="Projeto, nome e número da versão.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Projeto" required>
            <select name="projectId" required aria-label="Projeto" className={selectClass} defaultValue={version?.projectId ?? projectId ?? ""}><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </FormField>
          <FormField label="Nome da versão" htmlFor="release-name" required>
            <Input id="release-name" name="name" placeholder="Ex.: Lançamento Q1" defaultValue={version?.name ?? ""} required />
          </FormField>
          <FormField label="Número da versão" htmlFor="release-number" className="md:col-span-2" hint="Opcional. Formato livre; convencionalmente semântico (MAJOR.MINOR.PATCH, ex.: 1.0.0 / 1.1.0 / 1.1.1). Sem bloqueio.">
            <Input id="release-number" name="number" placeholder="1.0.0" defaultValue={version?.number ?? ""} className="max-w-xs" />
          </FormField>
        </div>
      </FormSection>

      {/* Grupo 2 — Planejamento */}
      <FormSection title="Planejamento" description="Status e data prevista de lançamento.">
        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Status"><select name="status" aria-label="Status" className={selectClass} defaultValue={version?.status ?? "PLANNED"}>{RELEASE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></FormField>
          <FormField label="Data prevista de lançamento" htmlFor="release-target"><Input id="release-target" name="targetDate" type="date" aria-label="Data alvo" defaultValue={targetDateStr} /></FormField>
        </div>
      </FormSection>

      {/* Grupo 3 — Detalhes da entrega */}
      <FormSection title="Detalhes da entrega" description="Descrição e changelog.">
        <div className="grid gap-4">
          <FormField label="Descrição" htmlFor="release-description"><Textarea id="release-description" name="description" placeholder="Descrição da versão" className="min-h-[80px]" defaultValue={version?.description ?? ""} /></FormField>
          <FormField label="Changelog" htmlFor="release-changelog" hint="Preserva a estrutura. Categorias não são reescritas automaticamente."><Textarea id="release-changelog" name="changelog" placeholder={"## Novidades\n- ...\n\n## Correções\n- ..."} className="min-h-[140px] font-mono text-sm" defaultValue={version?.changelog ?? ""} /></FormField>
        </div>
      </FormSection>

      <FormFooter cancelHref={cancelHref}>
        <Button type="submit" disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} {submitLabel}</Button>
      </FormFooter>
    </form>
  );
}
