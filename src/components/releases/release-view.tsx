"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, Filter, X, LayoutGrid, List as ListIcon, Calendar, FolderKanban, GitBranch, Clock, Pencil, Trash2, CheckSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { formatDate } from "@/lib/dates";
import { ReleaseStatusBadge, RELEASE_STATUS_LABELS } from "./release-badges";
import { ReleaseChecklist, type ChecklistItem } from "./release-checklist";
import type { deleteReleaseAction as DeleteReleaseAction } from "@/modules/releases/actions";

export type ReleaseRow = {
  id: string; name: string; number: string | null; projectId: string; projectName: string | null;
  status: string; targetDate: string | null; releasedAt: string | null; description: string | null; changelog: string | null;
  createdAt: string; updatedAt: string; checklist: ChecklistItem[];
};

const selectClass = "h-9 rounded-md border border-border/70 bg-background px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function ReleaseView({
  rows,
  projects,
  deleteReleaseAction,
  newVersionHref = "#nova-versao",
}: {
  rows: ReleaseRow[];
  projects: { id: string; name: string }[];
  deleteReleaseAction: typeof DeleteReleaseAction;
  newVersionHref?: string;
}) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [projectId, setProjectId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState("inprogress");
  const [view, setView] = useState<"list" | "cards">("cards");

  const filtered = useMemo(() => {
    let list = rows.slice();
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((r) => r.name.toLowerCase().includes(q) || (r.number ?? "").toLowerCase().includes(q) || (r.projectName ?? "").toLowerCase().includes(q));
    if (status) list = list.filter((r) => r.status === status);
    if (projectId) list = list.filter((r) => r.projectId === projectId);
    if (from) list = list.filter((r) => (r.targetDate ?? "").slice(0, 10) >= from);
    if (to) list = list.filter((r) => (r.targetDate ?? "").slice(0, 10) <= to);
    const STATUS_ORDER: Record<string, number> = { IN_PROGRESS: 0, PLANNED: 1, RELEASED: 2, CANCELLED: 3 };
    list.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "number") return (a.number ?? "").localeCompare(b.number ?? "");
      if (sort === "status") return (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
      if (sort === "release") return (a.targetDate ?? "").localeCompare(b.targetDate ?? "");
      if (sort === "updated") return (b.updatedAt ?? "").localeCompare(a.updatedAt ?? "");
      // default: in progress, upcoming, planned, released
      const rank = (r: ReleaseRow) => (r.status === "IN_PROGRESS" ? 0 : r.status === "PLANNED" ? 1 : r.status === "RELEASED" ? 2 : 3);
      const ra = rank(a), rb = rank(b);
      if (ra !== rb) return ra - rb;
      return (a.targetDate ?? "").localeCompare(b.targetDate ?? "");
    });
    return list;
  }, [rows, query, status, projectId, from, to, sort]);

  const hasFilters = Boolean(query || status || projectId || from || to);
  function clear() { setQuery(""); setStatus(""); setProjectId(""); setFrom(""); setTo(""); }

  return (
    <div className="space-y-4" suppressHydrationWarning>
      {/* Pesquisa e filtros */}
      <Card><CardContent className="space-y-3 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1"><Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar nome ou número" className="h-9 pl-8" aria-label="Pesquisar" /></div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={selectClass} aria-label="Status"><option value="">Status</option>{Object.entries(RELEASE_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={selectClass} aria-label="Projeto"><option value="">Projeto</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          {hasFilters && <Button variant="ghost" size="sm" onClick={clear}><X className="size-4" /> Limpar</Button>}
        </div>
        <details className="group"><summary className="flex cursor-pointer list-none items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"><Filter className="size-3.5" /> Filtros avançados</summary>
          <div className="mt-2 flex flex-wrap items-center gap-2"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-9 w-[150px] text-xs" aria-label="Lançamento de" /><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-9 w-[150px] text-xs" aria-label="Lançamento até" /></div>
        </details>
        {hasFilters && <div className="flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3 text-xs"><span className="text-muted-foreground">Filtros ativos:</span>{query && <Chip label={`busca: ${query}`} />}{status && <Chip label={`status: ${RELEASE_STATUS_LABELS[status] ?? status}`} />}{projectId && <Chip label={`projeto: ${projects.find((p) => p.id === projectId)?.name ?? projectId}`} />}{from && <Chip label={`de ${from}`} />}{to && <Chip label={`até ${to}`} />}</div>}
      </CardContent></Card>

      {/* Navegação e visualização */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">{filtered.length} versão{filtered.length !== 1 ? "s" : ""}</p>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">Ordenar<select value={sort} onChange={(e) => setSort(e.target.value)} className="h-8 rounded-md border border-border/70 bg-background px-2 text-xs"><option value="inprogress">Em andamento / próximos</option><option value="release">Data de lançamento</option><option value="updated">Mais recentemente atualizadas</option><option value="name">Nome</option><option value="number">Número da versão</option><option value="status">Status</option></select></label>
          <div className="inline-flex rounded-lg border border-border/60 bg-muted/40 p-0.5" role="tablist" aria-label="Visualização">
            <button type="button" onClick={() => setView("list")} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${view === "list" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-pressed={view === "list"}><ListIcon className="size-3.5" /> Lista</button>
            <button type="button" onClick={() => setView("cards")} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${view === "cards" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`} aria-pressed={view === "cards"}><LayoutGrid className="size-3.5" /> Cards</button>
          </div>
        </div>
      </div>

      {/* Listagem */}
      {filtered.length === 0 ? (
        hasFilters ? <EmptyState icon="search" title="Nenhum resultado" description="Nenhuma versão corresponde à pesquisa ou filtros selecionados." action={<Button size="sm" variant="outline" onClick={clear}>Limpar filtros</Button>} /> : <EmptyState icon="empty" title="Nenhuma versão cadastrada" description="Crie sua primeira versão para começar a planejar entregas." action={<Button size="sm" render={<Link href={newVersionHref} />}>Nova versão</Button>} />
      ) : view === "list" ? (
        <div className="overflow-x-auto rounded-lg border border-border/60"><Table>
          <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="text-xs">Versão</TableHead><TableHead className="text-xs">Projeto</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs">Lançamento</TableHead><TableHead className="text-xs">Checklist</TableHead><TableHead className="text-xs">Atualizado</TableHead><TableHead className="text-right text-xs">Ações</TableHead></TableRow></TableHeader>
          <TableBody>{filtered.map((r) => { const done = r.checklist.filter((c) => c.done).length; const pct = r.checklist.length ? Math.round((done / r.checklist.length) * 100) : 0; return (
            <TableRow key={r.id}><TableCell className="max-w-[240px]"><p className="font-medium">{r.number ? `${r.number} — ` : ""}{r.name}</p>{r.description && <p className="line-clamp-1 text-xs text-muted-foreground">{r.description}</p>}</TableCell><TableCell className="text-muted-foreground">{r.projectName ?? "—"}</TableCell><TableCell><ReleaseStatusBadge status={r.status} /></TableCell><TableCell className="whitespace-nowrap text-xs text-muted-foreground">{r.targetDate ? formatDate(r.targetDate) : "—"}</TableCell><TableCell className="text-xs"><span className="inline-flex items-center gap-1"><CheckSquare className="size-3" />{done}/{r.checklist.length} · {pct}%</span></TableCell><TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(r.updatedAt)}</TableCell><TableCell className="text-right"><div className="flex justify-end gap-0.5"><Button size="sm" variant="ghost" className="h-8 px-2" render={<Link href={`/releases/${r.id}`} />} aria-label="Ver"><Pencil className="size-3.5" /></Button><ConfirmDeleteForm action={deleteReleaseAction.bind(null, r.id)} title="Excluir versão?" itemLabel={r.name} variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-destructive" ariaLabel="Excluir" triggerLabel={<Trash2 className="size-3.5" />} /></div></TableCell></TableRow>
          ); })}</TableBody>
        </Table></div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{filtered.map((r) => <ReleaseCard key={r.id} r={r} deleteReleaseAction={deleteReleaseAction} />)}</div>
      )}
    </div>
  );
}

function ReleaseCard({ r, deleteReleaseAction }: { r: ReleaseRow; deleteReleaseAction: typeof DeleteReleaseAction }) {
  return (
    <Card className="flex flex-col"><CardHeader className="pb-2"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="truncate font-medium">{r.number ? `${r.number} — ` : ""}{r.name}</p><p className="inline-flex items-center gap-1 text-xs text-muted-foreground"><FolderKanban className="size-3" />{r.projectName ?? "—"}</p></div><ReleaseStatusBadge status={r.status} /></div></CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        {r.description && <p className="line-clamp-2 text-xs text-muted-foreground">{r.description}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground"><span className="inline-flex items-center gap-1"><Calendar className="size-3" />{r.targetDate ? formatDate(r.targetDate) : "Sem data"}</span>{r.number && <span className="inline-flex items-center gap-1"><GitBranch className="size-3" />{r.number}</span>}<span className="inline-flex items-center gap-1"><Clock className="size-3" />{formatDate(r.updatedAt)}</span></div>
        <ReleaseChecklist versionId={r.id} items={r.checklist} />
        <div className="mt-auto flex items-center justify-between border-t border-border/50 pt-2"><Badge variant="outline" className="text-[10px]">{r.changelog ? "Changelog" : "Sem changelog"}</Badge><div className="flex gap-1"><Button size="sm" variant="ghost" className="h-7 px-2" render={<Link href={`/releases/${r.id}`} />}>Ver</Button><ConfirmDeleteForm action={deleteReleaseAction.bind(null, r.id)} title="Excluir versão?" itemLabel={r.name} variant="ghost" size="sm" className="h-7 px-1.5 text-muted-foreground hover:text-destructive" ariaLabel="Excluir" triggerLabel={<Trash2 className="size-3.5" />} /></div></div>
      </CardContent></Card>
  );
}

function Chip({ label }: { label: string }) { return <span className="rounded-md border border-border/60 bg-muted/40 px-1.5 py-0.5">{label}</span>; }
