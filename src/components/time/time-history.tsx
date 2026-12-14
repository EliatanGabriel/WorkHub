"use client";

import { useMemo, useState } from "react";
import { Search, Timer, PencilLine, History, ChevronLeft, ChevronRight, Trash2, Inbox, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { formatDate } from "@/lib/dates";
import { fmtMinutes } from "./format";
import type { deleteTimeEntryAction as DeleteTimeEntryAction } from "@/modules/time/actions";

export type TimeHistoryEntry = {
  id: string;
  startedAt: string;
  description: string | null;
  source: string;
  durationMinutes: number;
  taskTitle: string | null;
  projectName: string | null;
  projectId: string | null;
};

const selectClass =
  "h-8 rounded-md border border-border/70 bg-background px-2 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const PAGE_SIZE = 10;

function SourceBadge({ source }: { source: string }) {
  if (source === "TIMER") {
    return <Badge variant="secondary" className="gap-1 bg-primary/10 text-primary ring-1 ring-primary/20"><Timer className="size-3" /> TIMER</Badge>;
  }
  if (source === "MANUAL") {
    return <Badge variant="outline" className="gap-1"><PencilLine className="size-3" /> MANUAL</Badge>;
  }
  return <Badge variant="outline">{source}</Badge>;
}

export function TimeHistory({
  entries,
  deleteTimeEntryAction,
}: {
  entries: TimeHistoryEntry[];
  deleteTimeEntryAction: typeof DeleteTimeEntryAction;
}) {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("");
  const [projectId, setProjectId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [sort, setSort] = useState<"recent" | "oldest" | "duration">("recent");
  const [page, setPage] = useState(1);

  const projects = useMemo(() => {
    const map = new Map<string, string>();
    for (const e of entries) if (e.projectId && e.projectName) map.set(e.projectId, e.projectName);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [entries]);

  const filtered = useMemo(() => {
    let list = entries.slice();
    const q = query.trim().toLowerCase();
    if (q) list = list.filter((e) => (e.description ?? "").toLowerCase().includes(q) || (e.taskTitle ?? "").toLowerCase().includes(q) || (e.projectName ?? "").toLowerCase().includes(q));
    if (source) list = list.filter((e) => e.source === source);
    if (projectId) list = list.filter((e) => e.projectId === projectId);
    if (from) list = list.filter((e) => e.startedAt.slice(0, 10) >= from);
    if (to) list = list.filter((e) => e.startedAt.slice(0, 10) <= to);
    list.sort((a, b) => {
      if (sort === "duration") return b.durationMinutes - a.durationMinutes;
      const diff = new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime();
      return sort === "recent" ? diff : -diff;
    });
    return list;
  }, [entries, query, source, projectId, from, to, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const hasFilters = Boolean(query || source || projectId || from || to);
  function clearFilters() { setQuery(""); setSource(""); setProjectId(""); setFrom(""); setTo(""); setPage(1); }
  function setF<T>(setter: (v: T) => void, v: T) { setter(v); setPage(1); }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary"><History className="size-4" /></span>
            <CardTitle className="text-base">Apontamentos ({entries.length})</CardTitle>
          </div>
          <span className="text-xs text-muted-foreground">{filtered.length} exibido{filtered.length !== 1 ? "s" : ""}</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {entries.length === 0 ? (
          <EmptyState
            icon="empty"
            title="Nenhum apontamento ainda"
            description="Inicie o cronômetro ou adicione um apontamento manual para começar a registrar seu tempo."
            className="py-10"
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button size="sm" onClick={() => document.getElementById("main-timer")?.scrollIntoView({ behavior: "smooth", block: "center" })}><Timer className="size-3.5" /> Iniciar cronômetro</Button>
                <Button size="sm" variant="outline" onClick={() => document.getElementById("manual-entry")?.scrollIntoView({ behavior: "smooth", block: "center" })}><PencilLine className="size-3.5" /> Apontamento manual</Button>
              </div>
            }
          />
        ) : (
          <>
            {/* Compact filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[160px] flex-1">
                <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input value={query} onChange={(e) => setF(setQuery, e.target.value)} placeholder="Buscar descrição, tarefa, projeto" className="h-8 pl-7 text-xs" />
              </div>
              <select value={source} onChange={(e) => setF(setSource, e.target.value)} className={selectClass} aria-label="Filtrar por origem">
                <option value="">Todas origens</option>
                <option value="TIMER">TIMER</option>
                <option value="MANUAL">MANUAL</option>
              </select>
              {projects.length > 0 && (
                <select value={projectId} onChange={(e) => setF(setProjectId, e.target.value)} className={selectClass} aria-label="Filtrar por projeto">
                  <option value="">Todos projetos</option>
                  {projects.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                </select>
              )}
              <Input type="date" value={from} onChange={(e) => setF(setFrom, e.target.value)} className="h-8 w-[140px] text-xs" aria-label="Período de" />
              <Input type="date" value={to} onChange={(e) => setF(setTo, e.target.value)} className="h-8 w-[140px] text-xs" aria-label="Período até" />
              <select value={sort} onChange={(e) => setF(setSort, e.target.value as typeof sort)} className={selectClass} aria-label="Ordenar">
                <option value="recent">Mais recentes</option>
                <option value="oldest">Mais antigos</option>
                <option value="duration">Maior duração</option>
              </select>
              {hasFilters && <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 px-2 text-xs"><X className="size-3.5" /> Limpar</Button>}
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-lg border border-border/60">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-xs">Data</TableHead>
                    <TableHead className="text-xs">Tarefa</TableHead>
                    <TableHead className="text-xs">Projeto</TableHead>
                    <TableHead className="text-xs">Descrição</TableHead>
                    <TableHead className="text-xs">Origem</TableHead>
                    <TableHead className="text-right text-xs">Duração</TableHead>
                    <TableHead className="text-right text-xs"><span className="sr-only">Ação</span></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pageItems.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(e.startedAt)}</TableCell>
                      <TableCell className="max-w-[180px] truncate text-sm">{e.taskTitle ?? "—"}</TableCell>
                      <TableCell className="max-w-[160px] truncate text-sm">{e.projectName ?? "—"}</TableCell>
                      <TableCell className="max-w-[240px] truncate text-sm text-muted-foreground">{e.description ?? "—"}</TableCell>
                      <TableCell><SourceBadge source={e.source} /></TableCell>
                      <TableCell className="text-right text-sm font-semibold tabular-nums">{fmtMinutes(e.durationMinutes)}</TableCell>
                      <TableCell className="text-right">
                        <ConfirmDeleteForm action={deleteTimeEntryAction.bind(null, e.id)} title="Excluir apontamento?" description="O registro de tempo será removido." variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-destructive" ariaLabel="Excluir apontamento" triggerLabel={<Trash2 className="size-3.5" />} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {pageItems.length === 0 && (
                    <TableRow><TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground"><Inbox className="mx-auto mb-1 size-4" /> Nenhum apontamento com esses filtros.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Página {currentPage} de {totalPages} · {filtered.length} registro{filtered.length !== 1 ? "s" : ""}</span>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" className="h-8 px-2" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft className="size-3.5" /></Button>
                  <Button variant="outline" size="sm" className="h-8 px-2" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight className="size-3.5" /></Button>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
