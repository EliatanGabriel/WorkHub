"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, X, Copy, Pencil, Trash2, Package, LayoutTemplate, FolderKanban, FileText, FlaskConical, CheckSquare, Clock, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/shared/form-select";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { formatDate } from "@/lib/dates";
import { KIND_LABELS } from "./template-form";
import type { deleteTemplateAction as DeleteTemplateAction, duplicateTemplateAction as DuplicateTemplateAction, instantiateTemplateAction as InstantiateTemplateAction } from "@/modules/templates/actions";

export type TemplateRow = { id: string; kind: string; name: string; description: string | null; payload: string; createdAt: string; updatedAt: string };

const KIND_ICON: Record<string, React.ElementType> = { PROJECT: FolderKanban, DEMAND: FileText, TEST_PLAN: FlaskConical, TEST_CASE: FlaskConical, CHECKLIST: CheckSquare };

export function TemplateView({
  rows,
  deleteTemplateAction,
  duplicateTemplateAction,
  instantiateTemplateAction,
  projects,
  plans = [],
  versions = [],
  newTemplateHref = "#novo-modelo",
}: {
  rows: TemplateRow[];
  deleteTemplateAction: typeof DeleteTemplateAction;
  duplicateTemplateAction: typeof DuplicateTemplateAction;
  instantiateTemplateAction: typeof InstantiateTemplateAction;
  projects: { id: string; name: string }[];
  plans?: { id: string; name: string }[];
  versions?: { id: string; name: string }[];
  newTemplateHref?: string;
}) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [sort, setSort] = useState("updated");

  const filtered = useMemo(() => {
    let list = rows.slice();
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((r) => r.name.toLowerCase().includes(q) || (r.description ?? "").toLowerCase().includes(q));
    if (kind) list = list.filter((r) => r.kind === kind);
    list.sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "created" ? (b.createdAt ?? "").localeCompare(a.createdAt ?? "") : (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
    return list;
  }, [rows, query, kind, sort]);

  const hasFilters = Boolean(query || kind);
  function clear() { setQuery(""); setKind(""); }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[180px]"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nome" className="h-9 w-full pl-8" aria-label="Pesquisar" /></div>
          <FormSelect value={kind} onValueChange={setKind} ariaLabel="Filtrar por tipo" triggerClassName="h-9 w-44" options={[{ value: "", label: "Todos os tipos" }, ...Object.entries(KIND_LABELS).map(([k, v]) => ({ value: k, label: v }))]} />
          <FormSelect value={sort} onValueChange={setSort} ariaLabel="Ordenar" triggerClassName="h-9 w-56" options={[{ value: "updated", label: "Mais recentemente atualizados" }, { value: "created", label: "Mais recentemente criados" }, { value: "name", label: "Nome" }]} />
          {hasFilters && <Button variant="ghost" size="sm" onClick={clear}><X className="size-4" /> Limpar</Button>}
        </div>
        <p className="text-xs text-muted-foreground">{filtered.length} modelo{filtered.length !== 1 ? "s" : ""}</p>
      </div>

      {filtered.length === 0 ? (
        hasFilters ? <EmptyState icon="search" title="Nenhum resultado" description="Nenhum modelo corresponde à pesquisa ou filtros." action={<Button size="sm" variant="outline" onClick={clear}>Limpar filtros</Button>} /> : <EmptyState icon="empty" title="Nenhum modelo cadastrado." description="Crie seu primeiro modelo reutilizável acima." action={<Button size="sm" render={<Link href={newTemplateHref} />}><Package className="size-3.5" /> Criar modelo</Button>} />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((t) => { const Icon = KIND_ICON[t.kind] ?? LayoutTemplate; return (
          <Card key={t.id} className="flex flex-col"><CardHeader className="pb-2"><div className="flex items-start justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="size-4" /></span><div className="min-w-0"><p className="truncate font-medium">{t.name}</p><Badge variant="secondary" className="mt-0.5 text-[10px]">{KIND_LABELS[t.kind] ?? t.kind}</Badge></div></div></div></CardHeader>
            <CardContent className="flex flex-1 flex-col gap-2.5"><p className="line-clamp-2 text-xs text-muted-foreground">{t.description || "Sem descrição."}</p><pre className="max-h-24 overflow-auto rounded-md bg-muted/50 p-2 text-[10px] leading-4 text-muted-foreground">{t.payload}</pre>
              <p className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="size-3" />{formatDate(t.updatedAt)}</p>
              <div className="mt-auto space-y-2 border-t border-border/50 pt-2">
                {/* Integração: instanciar no módulo de destino (preserva campos/regras) */}
                <form action={instantiateTemplateAction.bind(null, t.id)} className="flex flex-wrap gap-1">
                  <Input name="title" placeholder="Título (opcional)" className="h-7 flex-1 text-xs" />
                  <FormSelect name="projectId" defaultValue="" ariaLabel="Projeto" triggerClassName="h-7 w-44 text-[11px]" options={[{ value: "", label: "Projeto do payload" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
                  {t.kind === "TEST_CASE" ? <FormSelect name="planId" defaultValue="" ariaLabel="Plano de teste" triggerClassName="h-7 w-44 text-[11px]" options={[{ value: "", label: "Plano do payload" }, ...plans.map((p) => ({ value: p.id, label: p.name }))]} /> : null}
                  {t.kind === "CHECKLIST" ? <FormSelect name="versionId" defaultValue="" ariaLabel="Versão" triggerClassName="h-7 w-44 text-[11px]" options={[{ value: "", label: "Nova tarefa com checklist" }, ...versions.map((v) => ({ value: v.id, label: v.name }))]} /> : null}
                  <Button type="submit" size="sm" variant="outline" className="h-7 px-2 text-xs"><Sparkles className="size-3.5" /> Usar modelo</Button>
                </form>
                <div className="flex flex-wrap gap-1">
                  <Button size="sm" variant="ghost" className="h-7 px-2" render={<Link href={`/templates/${t.id}`} />}><Pencil className="size-3.5" /> Ver/Editar</Button>
                  <form action={duplicateTemplateAction.bind(null, t.id)}><Button type="submit" size="sm" variant="ghost" className="h-7 px-2" aria-label="Duplicar"><Copy className="size-3.5" /> Duplicar</Button></form>
                  <ConfirmDeleteForm action={deleteTemplateAction.bind(null, t.id)} title="Excluir modelo?" itemLabel={t.name} variant="ghost" size="sm" className="h-7 px-2 text-muted-foreground hover:text-destructive" ariaLabel="Excluir" triggerLabel={<Trash2 className="size-3.5" />} />
                </div>
              </div>
            </CardContent></Card>
        ); })}</div>
      )}
    </div>
  );
}
