"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  FileText,
  ListChecks,
  Paperclip,
  Settings2,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete";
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

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{children}{required && <span className="ml-0.5 text-primary">*</span>}</span>;
}

const selectClass = "h-9 w-full rounded-md border bg-background px-3 text-sm text-foreground transition-colors hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const inputClass = "h-9 w-full rounded-md border bg-background px-3 text-sm placeholder:text-muted-foreground/80";

function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;

function isLikelyAccepted(file: File) {
  if (file.type.startsWith("image/") || file.type.startsWith("video/")) return true;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return ["pdf", "txt", "md", "csv", "json", "zip", "docx", "xlsx", "png", "jpg", "jpeg", "webp", "gif", "mp4", "webm", "mov", "avi"].includes(ext);
}

function Section({ id, icon: Icon, title, subtitle, children, className }: { id?: string; icon: React.ComponentType<{ className?: string }>; title: string; subtitle?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`rounded-xl border border-border/60 bg-muted/10 p-4 ${className ?? ""}`}>
      <div className="mb-3 flex items-center gap-2">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Icon className="size-3.5" aria-hidden /></span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold tracking-tight">{title}</h3>
          {subtitle && <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function severityTone(severity: string) {
  if (severity === "CRITICAL") return "border-red-500/30 bg-red-500/10 text-red-500";
  if (severity === "HIGH") return "border-orange-500/30 bg-orange-500/10 text-orange-500";
  if (severity === "MEDIUM") return "border-amber-500/30 bg-amber-500/10 text-amber-500";
  return "border-slate-500/30 bg-slate-500/10 text-slate-400";
}

function priorityTone(priority: string) {
  if (priority === "URGENTE" || priority === "CRITICA") return "border-red-500/30 bg-red-500/10 text-red-500";
  if (priority === "ALTA") return "border-orange-500/30 bg-orange-500/10 text-orange-500";
  if (priority === "MEDIA") return "border-amber-500/30 bg-amber-500/10 text-amber-500";
  return "border-slate-500/30 bg-slate-500/10 text-slate-400";
}

function statusTone(status: string) {
  if (status === "CORRIGIDO" || status === "FECHADO" || status === "CONCLUIDA") return "border-emerald-500/30 bg-emerald-500/10 text-emerald-500";
  if (status === "REPROVADO") return "border-red-500/30 bg-red-500/10 text-red-500";
  if (status === "EM_DESENVOLVIMENTO" || status === "EM_ANDAMENTO") return "border-amber-500/30 bg-amber-500/10 text-amber-500";
  if (status === "AGUARDANDO_RETESTE" || status === "EM_REVISAO") return "border-violet-500/30 bg-violet-500/10 text-violet-500";
  return "border-blue-500/30 bg-blue-500/10 text-blue-500";
}

export type BugFormModalProps = {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  value?: BugFormValue;
  projects: BugProject[];
  users: BugUser[];
  onSubmit: (formData: FormData) => Promise<void>;
  onDelete?: () => Promise<void>;
  submitLabel?: string;
}

export function BugFormModal(props: BugFormModalProps) {
  if (!props.open) return null;
  return <BugFormModalContent {...props} key={props.mode + (props.value?.title ?? "") + (props.value?.registeredAt ?? "")} />;
}

function BugFormModalContent({
  onClose,
  mode,
  value,
  projects,
  users,
  onSubmit,
  onDelete,
  submitLabel,
}: BugFormModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const evidenceInputRef = useRef<HTMLInputElement | null>(null);

  // Field tones for discrete severity/priority/status indicators (rendered labels inside selects)
  const [severityValue, setSeverityValue] = useState(value?.severity ?? "MEDIUM");
  const [priorityValue, setPriorityValue] = useState(value?.priority ?? "MEDIA");
  const [statusValue, setStatusValue] = useState(value?.status ?? "ABERTO");

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape" && !submitting) onClose(); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  function addEvidence(incoming: FileList | File[]) {
    setEvidenceError(null);
    const additions: File[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(incoming)) {
      if (file.size > MAX_ATTACHMENT_SIZE) rejected.push(`${file.name}: excede 10MB`);
      else if (!isLikelyAccepted(file)) rejected.push(`${file.name}: tipo não permitido`);
      else additions.push(file);
    }
    if (rejected.length) setEvidenceError(rejected.slice(0, 3).join(" · "));
    if (additions.length) {
      setEvidenceFiles((current) => {
        const seen = new Set(current.map((f) => `${f.name}-${f.size}`));
        const fresh = additions.filter((f) => !seen.has(`${f.name}-${f.size}`));
        return [...current, ...fresh];
      });
    }
  }

  function removeEvidence(index: number) { setEvidenceFiles((current) => current.filter((_, i) => i !== index)); }

  async function handleSubmit(formData: FormData) {
    const title = String(formData.get("title") ?? "").trim();
    if (!title) { setTitleError("Informe um título objetivo para o bug."); return; }
    setTitleError(null); setSubmitting(true); setError(null);
    try {
      formData.delete("evidence");
      for (const file of evidenceFiles) formData.append("evidence", file, file.name);
      await onSubmit(formData);
      setEvidenceFiles([]);
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Falha ao salvar bug."); }
    finally { setSubmitting(false); }
  }

  const busy = submitting || deleting;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/60 p-3 sm:p-6" onClick={() => { if (!busy) onClose(); }}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="bug-form-title"
        className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-xl border border-border/70 bg-card shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Fixed header */}
        <div className="shrink-0 border-b border-border/60 px-4 py-3.5 sm:px-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id="bug-form-title" className="text-lg font-semibold tracking-tight">{mode === "create" ? "Novo bug" : "Editar bug"}</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {mode === "create" ? "Registre, classifique, atribua e documente o problema com evidências." : "Atualize informações, status, prioridade e responsável."}
              </p>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy} aria-label="Fechar" className="shrink-0"><X className="size-4" /></Button>
          </div>
        </div>

        {/* Scrollable middle */}
        <form action={handleSubmit} key={value?.title ?? "bug"} className="flex min-h-0 flex-1 flex-col" noValidate>
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
            {/* SECTION 1 — Identificação do problema */}
            <Section icon={FileText} title="Identificação do problema" subtitle="O que acontece, onde e em qual projeto.">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1.5 sm:col-span-2">
                  <FieldLabel required>Título do bug</FieldLabel>
                  <Input
                    name="title"
                    required
                    maxLength={240}
                    defaultValue={value?.title ?? ""}
                    placeholder="Ex.: Botão de salvar não responde ao clicar"
                    autoFocus
                    className="h-11 rounded-md border-border/70 bg-background px-3.5 text-base font-medium placeholder:text-muted-foreground/80"
                    aria-invalid={Boolean(titleError)}
                    aria-describedby={titleError ? "title-error" : undefined}
                  />
                  {titleError ? <p id="title-error" className="text-[11px] text-destructive">{titleError}</p> : <p className="text-[11px] text-muted-foreground">Identificação objetiva e curta do problema. *</p>}
                </label>

                <label className="space-y-1.5 sm:col-span-2">
                  <FieldLabel>Descrição detalhada</FieldLabel>
                  <Textarea name="description" rows={4} maxLength={5000} defaultValue={value?.description ?? ""} placeholder="Explicação detalhada do comportamento encontrado, contexto, ambiente e impacto." className="rounded-md border-border/70 bg-background placeholder:text-muted-foreground/80" />
                </label>

                <label className="space-y-1.5">
                  <FieldLabel>Projeto relacionado</FieldLabel>
                  <select name="projectId" defaultValue={value?.projectId ?? ""} className={selectClass}>
                    <option value="">Sem projeto</option>
                    {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <FieldLabel>Módulo / Tela afetada</FieldLabel>
                  <Input name="module" maxLength={160} defaultValue={value?.module ?? ""} placeholder="Ex.: Login, Kanban, Relatórios" className={inputClass} />
                </label>
              </div>
            </Section>

            {/* SECTION 2 — Classificação e atribuição */}
            <Section icon={Settings2} title="Classificação e atribuição" subtitle="Severidade, prioridade, status, responsável e prazo.">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <label className="space-y-1.5">
                  <FieldLabel>Severidade</FieldLabel>
                  <select name="severity" value={severityValue} onChange={(event) => setSeverityValue(event.target.value)} className={selectClass}>
                    {BUG_SEVERITIES.map((s) => <option key={s} value={s}>{BUG_SEVERITY_LABELS[s]}</option>)}
                  </select>
                  <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${severityTone(severityValue)}`}>{BUG_SEVERITY_LABELS[severityValue] ?? severityValue}</span>
                </label>

                <label className="space-y-1.5">
                  <FieldLabel>Prioridade</FieldLabel>
                  <select name="priority" value={priorityValue} onChange={(event) => setPriorityValue(event.target.value)} className={selectClass}>
                    {BUG_PRIORITIES.map((p) => <option key={p} value={p}>{BUG_PRIORITY_LABELS[p]}</option>)}
                  </select>
                  <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${priorityTone(priorityValue)}`}>{BUG_PRIORITY_LABELS[priorityValue] ?? priorityValue}</span>
                </label>

                <label className="space-y-1.5">
                  <FieldLabel>Status do bug</FieldLabel>
                  <select name="status" value={statusValue} onChange={(event) => setStatusValue(event.target.value)} className={selectClass}>
                    {BUG_STATUSES.map((s) => <option key={s} value={s}>{BUG_STATUS_LABELS[s]}</option>)}
                  </select>
                  <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${statusTone(statusValue)}`}>{BUG_STATUS_LABELS[statusValue] ?? statusValue}</span>
                </label>

                <label className="space-y-1.5">
                  <FieldLabel>Responsável pela correção</FieldLabel>
                  <select name="assigneeId" defaultValue={value?.assigneeId ?? ""} className={selectClass}>
                    <option value="">Sem responsável</option>
                    {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <FieldLabel>Prazo para resolução</FieldLabel>
                  <Input name="dueDate" type="date" defaultValue={value?.dueDate ?? ""} className={inputClass} />
                </label>

                <label className="space-y-1.5">
                  <FieldLabel>Data de registro</FieldLabel>
                  <Input name="registeredAt" type="date" defaultValue={value?.registeredAt ?? todayKey()} readOnly className={`${inputClass} text-muted-foreground`} />
                  <span className="block text-[10px] text-muted-foreground">Preenchida automaticamente pelo sistema.</span>
                </label>

                {/* Data de resolvido */}
                <label className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                  <FieldLabel>Data de resolvido</FieldLabel>
                  <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                    <Input name="resolvedAt" type="date" defaultValue={value?.resolvedAt ?? ""} readOnly className={`${inputClass} max-w-[180px] text-muted-foreground`} />
                    <span className="text-[10px] text-muted-foreground">Preenchida automaticamente quando o bug é marcado como resolvido; pode ser informada quando já houver resolução.</span>
                  </div>
                </label>
              </div>
            </Section>

            {/* SECTION 3 — Reprodução e validação */}
            <Section icon={ListChecks} title="Reprodução e validação" subtitle="Passos e comparação entre o resultado esperado e o obtido.">
              <div className="grid gap-3 lg:grid-cols-[1.1fr_1fr_1fr]">
                <label className="space-y-1.5">
                  <FieldLabel>Passos para reproduzir</FieldLabel>
                  <Textarea name="stepsToReproduce" rows={5} maxLength={5000} defaultValue={value?.stepsToReproduce ?? ""} placeholder={"1. Acesse...\n2. Clique em...\n3. Observe..."} className="rounded-md border-border/70 bg-background placeholder:text-muted-foreground/80" />
                </label>
                <label className="space-y-1.5">
                  <FieldLabel>Resultado esperado</FieldLabel>
                  <Textarea name="expectedResult" rows={5} maxLength={5000} defaultValue={value?.expectedResult ?? ""} placeholder="Comportamento correto do sistema" className="rounded-md border-border/70 bg-background placeholder:text-muted-foreground/80" />
                </label>
                <label className="space-y-1.5">
                  <FieldLabel>Resultado obtido</FieldLabel>
                  <Textarea name="actualResult" rows={5} maxLength={5000} defaultValue={value?.actualResult ?? ""} placeholder="Comportamento apresentado atualmente" className="rounded-md border-border/70 bg-background placeholder:text-muted-foreground/80" />
                </label>
              </div>
            </Section>

            {/* SECTION 4 — Evidências */}
            <Section icon={Paperclip} title="Evidências" subtitle="Imagens, vídeos e documentos (máx. 10MB cada)." >
              {mode === "create" ? (
                <div className="space-y-3">
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label="Arrastar e soltar arquivos ou selecionar"
                    onClick={() => evidenceInputRef.current?.click()}
                    onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); evidenceInputRef.current?.click(); } }}
                    onDragOver={(event) => { event.preventDefault(); setDragActive(true); }}
                    onDragLeave={(event) => { event.preventDefault(); setDragActive(false); }}
                    onDrop={(event) => { event.preventDefault(); setDragActive(false); addEvidence(event.dataTransfer.files); }}
                    className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-7 text-center transition-colors ${dragActive ? "border-primary bg-primary/5" : "border-border/70 bg-background hover:border-border hover:bg-muted/30"}`}
                  >
                    <Upload className="size-5 text-muted-foreground" aria-hidden />
                    <p className="text-sm font-medium">Arraste arquivos aqui ou <span className="text-primary">selecione</span></p>
                    <p className="text-[11px] text-muted-foreground">Imagens, vídeos, PDF, documentos, planilhas, ZIP… até 10MB por arquivo.</p>
                  </div>
                  <input
                    ref={evidenceInputRef}
                    type="file"
                    multiple
                    className="sr-only"
                    accept="image/*,video/*,.pdf,.txt,.md,.csv,.json,.zip,.docx,.xlsx"
                    onChange={(event) => { if (event.target.files) addEvidence(event.target.files); event.target.value = ""; }}
                  />
                  {evidenceError && <p className="text-[11px] text-destructive">{evidenceError}</p>}

                  {evidenceFiles.length > 0 ? (
                    <ul className="space-y-1.5" aria-label="Arquivos anexados">
                      {evidenceFiles.map((file, index) => (
                        <li key={`${file.name}-${file.size}-${index}`} className="flex items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-xs">
                          <FileText className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="min-w-0 flex-1 truncate font-medium">{file.name}</span>
                          <span className="shrink-0 text-[10px] text-muted-foreground">{formatFileSize(file.size)}</span>
                          <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-muted-foreground hover:text-destructive" aria-label={`Remover ${file.name}`} onClick={(event) => { event.stopPropagation(); removeEvidence(index); }}>
                            <X className="size-3.5" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="text-[11px] text-muted-foreground">Nenhum arquivo anexado.</p>}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Evidências anexadas + envio/remoção após salvar em `Anexos`, na página do bug.</p>
              )}
            </Section>

            {error && <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</p>}
          </div>

          {/* Fixed footer */}
          <div className="shrink-0 border-t border-border/60 px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center justify-end gap-2">
              {mode === "edit" && onDelete && (
                <ConfirmDeleteButton
                  title="Excluir bug?"
                  description="Evidências e histórico serão removidos."
                  variant="ghost"
                  size="sm"
                  className="mr-auto text-destructive hover:text-destructive"
                  disabled={busy}
                  onConfirm={async () => { setDeleting(true); try { await onDelete(); onClose(); } catch (err) { setError(err instanceof Error ? err.message : "Falha ao excluir."); throw err; } finally { setDeleting(false); } }}
                >
                  Excluir
                </ConfirmDeleteButton>
              )}
              <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancelar</Button>
              <Button type="submit" disabled={busy} className="gap-1.5">
                {submitting ? <><span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden /> Salvando...</> : <><CheckCircle2 className="size-4" /> {submitLabel ?? (mode === "create" ? "Criar bug" : "Salvar alterações")}</>}
              </Button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
