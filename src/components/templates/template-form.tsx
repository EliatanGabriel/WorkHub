"use client";

import { useState, useTransition } from "react";
import { Plus, Loader2, Check, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, FormFooter, FormSection } from "@/components/shared/form-parts";
import type { createTemplateAction, updateTemplateAction } from "@/modules/templates/actions";

export const KIND_LABELS: Record<string, string> = {
  PROJECT: "Projeto",
  DEMAND: "Demanda",
  TEST_PLAN: "Plano de teste",
  TEST_CASE: "Caso de teste",
  CHECKLIST: "Checklist",
};
const KINDS = Object.keys(KIND_LABELS);
const selectClass = "h-9 w-full rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export type TemplateValues = { id?: string; kind: string; name: string; description?: string | null; payload?: string };

function prettyPayload(p?: string): string {
  if (!p || !p.trim()) return "{}";
  try { return JSON.stringify(JSON.parse(p), null, 2); } catch { return p; }
}

export function TemplateForm({
  mode,
  template,
  action,
  submitLabel,
  cancelHref,
}: {
  mode: "create" | "edit";
  template?: TemplateValues;
  action: typeof createTemplateAction | typeof updateTemplateAction;
  submitLabel: string;
  cancelHref: string;
}) {
  const [kind, setKind] = useState(template?.kind ?? "PROJECT");
  const [payload, setPayload] = useState(prettyPayload(template?.payload));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);

  const bound = mode === "edit" && template?.id ? (action as typeof updateTemplateAction).bind(null, template.id) : action;

  function validateJson(v: string): boolean {
    if (!v.trim()) { setJsonError(null); return true; }
    try { JSON.parse(v); setJsonError(null); return true; }
    catch { setJsonError("Conteúdo inválido: não é um JSON válido."); return false; }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDone(false);
    if (!validateJson(payload)) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    fd.set("kind", kind);
    fd.set("payload", payload.trim() || "{}");
    startTransition(async () => {
      try { await (bound as (fd: FormData) => Promise<void>)(fd); setDone(true); if (mode === "create") { form.reset(); setPayload("{}"); setKind("PROJECT"); setJsonError(null); } }
      catch { /* server error surfaced by boundary/toast; keep form */ }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {/* Primeira linha — Informações básicas */}
      <FormSection title="Informações básicas" description="Tipo, nome e descrição do modelo.">
        <div className="grid gap-4 md:grid-cols-3">
          <FormField label="Tipo de modelo" required><select name="kind" aria-label="Tipo" className={selectClass} value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map((k) => <option key={k} value={k}>{KIND_LABELS[k]}</option>)}</select></FormField>
          <FormField label="Nome do modelo" htmlFor="tpl-name" required><Input id="tpl-name" name="name" placeholder="Nome do modelo" defaultValue={template?.name ?? ""} required minLength={2} maxLength={120} /></FormField>
          <FormField label="Descrição" htmlFor="tpl-desc"><Input id="tpl-desc" name="description" placeholder="Descrição" defaultValue={template?.description ?? ""} maxLength={2000} /></FormField>
        </div>
      </FormSection>

      {/* Segunda linha — Estrutura do modelo */}
      <FormSection title="Estrutura do modelo" description="Conteúdo inicial (JSON).">
        <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-start">
          <div className="space-y-1.5">
            <Textarea name="payload" value={payload} onChange={(e) => { setPayload(e.target.value); if (jsonError) validateJson(e.target.value); }} onBlur={() => validateJson(payload)} spellCheck={false} className={`min-h-[180px] resize-y font-mono text-sm ${jsonError ? "border-destructive focus-visible:ring-destructive" : ""}`} placeholder='{"title":"...","description":"..."}' />
            {jsonError ? <p className="flex items-center gap-1.5 text-xs text-destructive" role="alert"><TriangleAlert className="size-3.5" /> {jsonError}</p> : <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Check className="size-3.5 text-emerald-500" /> JSON válido · conteúdo editável</p>}
            <p className="text-xs text-muted-foreground">Use `{`{}`}` como estrutura inicial. Fonte monoespaçada.</p>
          </div>
          <div className="md:w-44"><Button type="submit" disabled={pending || !!jsonError} className="w-full md:mt-1">{pending ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} {submitLabel}</Button></div>
        </div>
      </FormSection>

      {done && <p className="text-xs text-emerald-600 dark:text-emerald-400">{mode === "create" ? "Modelo criado com sucesso." : "Modelo salvo."}</p>}
      {/* Mobile full-width submit fallback */}
      <div className="md:hidden"><FormFooter cancelHref={cancelHref}><Button type="submit" disabled={pending || !!jsonError} className="w-full">{pending ? "Salvando..." : submitLabel}</Button></FormFooter></div>
    </form>
  );
}
