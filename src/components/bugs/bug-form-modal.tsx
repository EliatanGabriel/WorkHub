"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BUG_PRIORITIES, BUG_PRIORITY_LABELS, BUG_SEVERITIES, BUG_SEVERITY_LABELS, BUG_STATUSES, BUG_STATUS_LABELS } from "@/lib/bugs";

export type BugProject = { id: string; name: string };
export type BugUser = { id: string; name: string; email?: string };
export type BugFormValue = {
  title?: string;
  description?: string;
  projectId?: string | null;
  module?: string | null;
  severity?: string;
  priority?: string;
  status?: string;
  assigneeId?: string | null;
  stepsToReproduce?: string;
  expectedResult?: string;
  actualResult?: string;
  registeredAt?: string | null;
  resolvedAt?: string | null;
  dueDate?: string | null;
};

function FieldLabel({ children }: { children: React.ReactNode }) { return <span className="text-xs font-medium text-muted-foreground">{children}</span>; }
const selectClass = "h-9 w-full rounded-md border bg-background px-3 text-sm";

export function BugFormModal({
  open,
  onClose,
  mode,
  value,
  projects,
  users,
  onSubmit,
  onDelete,
  submitLabel,
}: {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  value?: BugFormValue;
  projects: BugProject[];
  users: BugUser[];
  onSubmit: (formData: FormData) => Promise<void>;
  onDelete?: () => Promise<void>;
  submitLabel?: string;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  async function handleSubmit(formData: FormData) {
    setSubmitting(true); setError(null);
    try { await onSubmit(formData); onClose(); } catch (err) { setError(err instanceof Error ? err.message : "Falha ao salvar bug."); }
    finally { setSubmitting(false); }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 p-4 sm:p-6" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="bug-form-title" className="w-full max-w-2xl rounded-xl border bg-card p-4 shadow-2xl sm:p-5" onClick={(event) => event.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="bug-form-title" className="text-lg font-semibold">{mode === "create" ? "Novo bug" : "Editar bug"}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{mode === "create" ? "Registre o problema com contexto e reprodução." : "Atualize informações, status e responsável."}</p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Fechar"><X className="size-4" /></Button>
        </div>

        <form action={handleSubmit} key={value?.title ?? "bug"} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 sm:col-span-2">
              <FieldLabel>Título *</FieldLabel>
              <Input name="title" required maxLength={240} defaultValue={value?.title ?? ""} placeholder="Identificação objetiva do problema" autoFocus />
            </label>

            <label className="space-y-1.5 sm:col-span-2">
              <FieldLabel>Descrição</FieldLabel>
              <Textarea name="description" rows={3} maxLength={5000} defaultValue={value?.description ?? ""} placeholder="Explicação detalhada do comportamento encontrado" />
            </label>

            <label className="space-y-1.5">
              <FieldLabel>Projeto</FieldLabel>
              <select name="projectId" defaultValue={value?.projectId ?? ""} className={selectClass}>
                <option value="">Sem projeto</option>
                {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
            </label>

            <label className="space-y-1.5">
              <FieldLabel>Módulo / Tela</FieldLabel>
              <Input name="module" maxLength={160} defaultValue={value?.module ?? ""} placeholder="Ex.: Login, Kanban, Relatórios" />
            </label>

            <label className="space-y-1.5">
              <FieldLabel>Severidade</FieldLabel>
              <select name="severity" defaultValue={value?.severity ?? "MEDIUM"} className={selectClass}>
                {BUG_SEVERITIES.map((s) => <option key={s} value={s}>{BUG_SEVERITY_LABELS[s]}</option>)}
              </select>
            </label>

            <label className="space-y-1.5">
              <FieldLabel>Prioridade</FieldLabel>
              <select name="priority" defaultValue={value?.priority ?? "MEDIA"} className={selectClass}>
                {BUG_PRIORITIES.map((p) => <option key={p} value={p}>{BUG_PRIORITY_LABELS[p]}</option>)}
              </select>
            </label>

            <label className="space-y-1.5">
              <FieldLabel>Status</FieldLabel>
              <select name="status" defaultValue={value?.status ?? "ABERTO"} className={selectClass}>
                {BUG_STATUSES.map((s) => <option key={s} value={s}>{BUG_STATUS_LABELS[s]}</option>)}
              </select>
            </label>

            {mode === "edit" && (
              <label className="space-y-1.5">
                <FieldLabel>Responsável</FieldLabel>
                <select name="assigneeId" defaultValue={value?.assigneeId ?? ""} className={selectClass}>
                  <option value="">Sem responsável</option>
                  {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                </select>
              </label>
            )}
          </div>

          <details className="group rounded-lg border bg-muted/20 px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
              Mais opções
              <span className="text-[11px] text-muted-foreground">reprodução, resultado, evidências</span>
            </summary>
            <div className="mt-4 grid gap-3 border-t pt-4 sm:grid-cols-2">
              <label className="space-y-1.5 sm:col-span-2">
                <FieldLabel>Passos para reprodução</FieldLabel>
                <Textarea name="stepsToReproduce" rows={3} maxLength={5000} defaultValue={value?.stepsToReproduce ?? ""} placeholder="1. Acesse...&#10;2. Clique em...&#10;3. Observe..." />
              </label>
              <label className="space-y-1.5">
                <FieldLabel>Resultado esperado</FieldLabel>
                <Textarea name="expectedResult" rows={3} maxLength={5000} defaultValue={value?.expectedResult ?? ""} placeholder="Comportamento correto do sistema" />
              </label>
              <label className="space-y-1.5">
                <FieldLabel>Resultado obtido</FieldLabel>
                <Textarea name="actualResult" rows={3} maxLength={5000} defaultValue={value?.actualResult ?? ""} placeholder="Comportamento apresentado atualmente" />
              </label>
              <label className="space-y-1.5">
                <FieldLabel>Prazo / vencimento</FieldLabel>
                <Input name="dueDate" type="date" defaultValue={value?.dueDate ?? ""} />
              </label>
              <label className="space-y-1.5">
                <FieldLabel>Data de registro</FieldLabel>
                <Input name="registeredAt" type="date" defaultValue={value?.registeredAt ?? ""} />
              </label>
              <label className="space-y-1.5">
                <FieldLabel>Data de resolvido</FieldLabel>
                <Input name="resolvedAt" type="date" defaultValue={value?.resolvedAt ?? ""} />
              </label>
              {mode === "create" && (
                <label className="space-y-1.5">
                  <FieldLabel>Evidências</FieldLabel>
                  <Input name="evidence" type="file" multiple accept="image/*,video/*,.pdf,.zip,.txt,.md,.csv,.json,.docx,.xlsx" />
                  <span className="block text-[11px] text-muted-foreground">Imagens, vídeos e outros arquivos (máx. 10MB cada).</span>
                </label>
              )}
            </div>
          </details>

          {error && <p className="text-xs text-destructive">{error}</p>}

          <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
            {mode === "edit" && onDelete && (
              <Button type="button" variant="ghost" size="sm" className="mr-auto text-destructive hover:text-destructive" disabled={deleting || submitting} onClick={async () => { setDeleting(true); try { await onDelete(); onClose(); } catch (err) { setError(err instanceof Error ? err.message : "Falha ao excluir."); } finally { setDeleting(false); } }}>
                Excluir
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose} disabled={submitting || deleting}>Cancelar</Button>
            <Button type="submit" disabled={submitting || deleting}><CheckCircle2 className="size-4" /> {submitting ? "Salvando..." : submitLabel ?? (mode === "create" ? "Criar bug" : "Salvar alterações")}</Button>
          </div>
        </form>
      </section>
    </div>
  );
}