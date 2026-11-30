"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarDays, LayoutGrid, List, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { moveDemandStatusAction } from "@/modules/demands/actions";

type Row = {
  demand: { id: string; title: string; type: string; priority: string; status: string; dueDate: Date | null; updatedAt: Date; projectId: string | null; assigneeId: string | null; milestoneId: string | null };
  project: { id: string; name: string } | null;
  assignee: { id: string | null; name: string | null } | null;
  milestone: { id: string | null; name: string | null } | null;
};

const columns = [
  { id: "BACKLOG", label: "Backlog" }, { id: "A_FAZER", label: "A fazer" }, { id: "EM_ANDAMENTO", label: "Em andamento" },
  { id: "EM_REVISAO", label: "Em revisão" }, { id: "CONCLUIDA", label: "Concluída" }, { id: "CANCELADA", label: "Cancelada" },
] as const;

const statusMeta: Record<string, { label: string; dot: string }> = {
  BACKLOG: { label: "Backlog", dot: "bg-slate-400" },
  A_FAZER: { label: "A fazer", dot: "bg-sky-500" },
  EM_ANDAMENTO: { label: "Em andamento", dot: "bg-blue-500" },
  EM_REVISAO: { label: "Em revisão", dot: "bg-amber-500" },
  CONCLUIDA: { label: "Concluída", dot: "bg-emerald-500" },
  CANCELADA: { label: "Cancelada", dot: "bg-rose-500" },
};

const typeMeta: Record<string, { label: string; abbr: string; className: string }> = {
  BUG: { label: "Bug", abbr: "BUG", className: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
  MELHORIA: { label: "Melhoria", abbr: "MEL", className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" },
  IMPLEMENTACAO: { label: "Implementação", abbr: "IMP", className: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300" },
  TAREFA: { label: "Tarefa", abbr: "TAR", className: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300" },
};

const priorityMeta: Record<string, { label: string; className: string }> = {
  BAIXA: { label: "Baixa", className: "bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300" },
  MEDIA: { label: "Média", className: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300" },
  ALTA: { label: "Alta", className: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300" },
  CRITICA: { label: "Crítica", className: "bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300" },
};

const priorityVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = { BAIXA: "secondary", MEDIA: "outline", ALTA: "default", CRITICA: "destructive" };

function statusLabel(value: string) { return statusMeta[value]?.label ?? value; }
function typeLabel(value: string) { return typeMeta[value]?.label ?? value; }
function priorityLabel(value: string) { return priorityMeta[value]?.label ?? value; }
function demandKey(id: string) { return `DEM-${id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase()}`; }
function overdue(dueDate: Date | null, status: string) {
  if (!dueDate || status === "CONCLUIDA" || status === "CANCELADA") return false;
  return +new Date(dueDate) < Date.now();
}

export function DemandsView({ rows, projects, users, milestones }: { rows: Row[]; projects: { id: string; name: string }[]; users?: { id: string; name: string }[]; milestones?: { id: string; name: string }[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [q, setQ] = useState("");
  const [projectId, setProjectId] = useState(() => searchParams.get("projectId") ?? "all");
  const [assigneeId, setAssigneeId] = useState(() => searchParams.get("assigneeId") ?? "all");
  const [milestoneId, setMilestoneId] = useState(() => searchParams.get("milestoneId") ?? "all");
  const [type, setType] = useState("all");
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("updated_desc");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const urlProjectId = searchParams.get("projectId") ?? "all";
  const effectiveProjectId = urlProjectId !== "all" ? urlProjectId : projectId;
  const hasFilters = Boolean(q) || effectiveProjectId !== "all" || assigneeId !== "all" || milestoneId !== "all" || type !== "all" || priority !== "all" || status !== "all" || sort !== "updated_desc";

  const filtered = useMemo(() => {
    let data = [...rows];
    if (q) data = data.filter((r) => r.demand.title.toLowerCase().includes(q.toLowerCase()));
    if (effectiveProjectId !== "all") data = data.filter((r) => r.demand.projectId === effectiveProjectId || r.project?.id === effectiveProjectId);
    if (assigneeId !== "all") data = data.filter((r) => r.demand.assigneeId === assigneeId);
    if (milestoneId !== "all") data = data.filter((r) => r.demand.milestoneId === milestoneId);
    if (type !== "all") data = data.filter((r) => r.demand.type === type);
    if (priority !== "all") data = data.filter((r) => r.demand.priority === priority);
    if (status !== "all") data = data.filter((r) => r.demand.status === status);
    data.sort((a, b) => {
      if (sort === "updated_asc") return +new Date(a.demand.updatedAt) - +new Date(b.demand.updatedAt);
      if (sort === "due_asc") return (+new Date(a.demand.dueDate ?? "9999") - +new Date(b.demand.dueDate ?? "9999"));
      if (sort === "due_desc") return (+new Date(b.demand.dueDate ?? 0) - +new Date(a.demand.dueDate ?? 0));
      if (sort === "priority_desc") {
        const w: Record<string, number> = { CRITICA: 4, ALTA: 3, MEDIA: 2, BAIXA: 1 };
        return (w[b.demand.priority] ?? 0) - (w[a.demand.priority] ?? 0);
      }
      return +new Date(b.demand.updatedAt) - +new Date(a.demand.updatedAt);
    });
    return data;
  }, [rows, q, effectiveProjectId, assigneeId, milestoneId, type, priority, status, sort]);

  function move(id: string, nextStatus: string) {
    const current = rows.find((r) => r.demand.id === id)?.demand.status;
    if (!current || current === nextStatus) return;
    startTransition(async () => { await moveDemandStatusAction(id, nextStatus); });
  }

  function clearFilters() {
    setQ(""); setProjectId("all"); setAssigneeId("all"); setMilestoneId("all"); setType("all"); setPriority("all"); setStatus("all"); setSort("updated_desc");
    router.replace("/demands");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/20 p-2">
        <div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input aria-label="Buscar demandas" className="pl-8 w-56" placeholder="Buscar demanda..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={effectiveProjectId} onValueChange={(v) => { const next = v ?? "all"; setProjectId(next); router.replace(next === "all" ? "/demands" : `/demands?projectId=${next}`); }}><SelectTrigger aria-label="Projeto" className="w-44"><SelectValue placeholder="Projeto" /></SelectTrigger><SelectContent><SelectItem value="all">Todos projetos</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
        <Select value={assigneeId} onValueChange={(v) => setAssigneeId(v ?? "all")}><SelectTrigger aria-label="Responsável" className="w-44"><SelectValue placeholder="Responsável" /></SelectTrigger><SelectContent><SelectItem value="all">Todos responsáveis</SelectItem>{(users ?? []).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent></Select>
        <Select value={milestoneId} onValueChange={(v) => setMilestoneId(v ?? "all")}><SelectTrigger aria-label="Milestone" className="w-44"><SelectValue placeholder="Milestone" /></SelectTrigger><SelectContent><SelectItem value="all">Todos milestones</SelectItem>{(milestones ?? []).map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}</SelectContent></Select>
        <Select value={type} onValueChange={(v) => setType(v ?? "all")}><SelectTrigger aria-label="Tipo" className="w-36"><SelectValue placeholder="Tipo" /></SelectTrigger><SelectContent><SelectItem value="all">Todos tipos</SelectItem>{Object.entries(typeMeta).map(([value, meta]) => <SelectItem key={value} value={value}>{meta.label}</SelectItem>)}</SelectContent></Select>
        <Select value={priority} onValueChange={(v) => setPriority(v ?? "all")}><SelectTrigger aria-label="Prioridade" className="w-36"><SelectValue placeholder="Prioridade" /></SelectTrigger><SelectContent><SelectItem value="all">Todas prioridades</SelectItem>{Object.entries(priorityMeta).map(([value, meta]) => <SelectItem key={value} value={value}>{meta.label}</SelectItem>)}</SelectContent></Select>
        <Select value={status} onValueChange={(v) => setStatus(v ?? "all")}><SelectTrigger aria-label="Status" className="w-40"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">Todos status</SelectItem>{columns.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent></Select>
        <Select value={sort} onValueChange={(v) => setSort(v ?? "updated_desc")}><SelectTrigger aria-label="Ordenar" className="w-44"><SelectValue placeholder="Ordenar" /></SelectTrigger><SelectContent><SelectItem value="updated_desc">Atualização recente</SelectItem><SelectItem value="updated_asc">Atualização antiga</SelectItem><SelectItem value="due_asc">Prazo próximo</SelectItem><SelectItem value="due_desc">Prazo distante</SelectItem><SelectItem value="priority_desc">Prioridade</SelectItem></SelectContent></Select>
        <div className="ml-auto flex items-center gap-2">
          {hasFilters ? <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>Limpar filtros</Button> : null}
          {pending ? <span className="text-xs text-muted-foreground">Atualizando...</span> : null}
          <div className="flex rounded-md border p-0.5">
            <Button type="button" variant={view === "kanban" ? "secondary" : "ghost"} size="sm" aria-pressed={view === "kanban"} onClick={() => setView("kanban")}><LayoutGrid className="size-4" />Quadro</Button>
            <Button type="button" variant={view === "list" ? "secondary" : "ghost"} size="sm" aria-pressed={view === "list"} onClick={() => setView("list")}><List className="size-4" />Lista</Button>
          </div>
        </div>
      </div>

      {view === "list" ? (
        <Card><CardContent className="pt-6"><div className="overflow-x-auto"><Table>
          <TableHeader><TableRow><TableHead>Chave</TableHead><TableHead>Título</TableHead><TableHead>Projeto</TableHead><TableHead>Responsável</TableHead><TableHead>Milestone</TableHead><TableHead>Tipo</TableHead><TableHead>Prioridade</TableHead><TableHead>Status</TableHead><TableHead>Prazo</TableHead></TableRow></TableHeader>
          <TableBody>
            {filtered.map(({ demand, project, assignee, milestone }) => (
              <TableRow key={demand.id}>
                <TableCell className="font-mono text-xs text-muted-foreground">{demandKey(demand.id)}</TableCell>
                <TableCell className="font-medium"><Link href={`/demands/${demand.id}`} className="hover:underline">{demand.title}</Link></TableCell>
                <TableCell>{project?.name ?? "—"}</TableCell>
                <TableCell>{assignee?.name ?? "—"}</TableCell>
                <TableCell>{milestone?.name ?? "—"}</TableCell>
                <TableCell><Badge variant="outline">{typeLabel(demand.type)}</Badge></TableCell>
                <TableCell><Badge variant={priorityVariant[demand.priority] ?? "outline"}>{priorityLabel(demand.priority)}</Badge></TableCell>
                <TableCell><span className="inline-flex items-center gap-1.5"><span className={cn("size-2 rounded-full", statusMeta[demand.status]?.dot ?? "bg-muted-foreground")} />{statusLabel(demand.status)}</span></TableCell>
                <TableCell>{formatDate(demand.dueDate)}</TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && <TableRow><TableCell colSpan={9} className="text-muted-foreground">Nenhuma demanda.</TableCell></TableRow>}
          </TableBody>
        </Table></div></CardContent></Card>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">Arraste os cards entre colunas para mudar o status. O board rola horizontalmente sem afetar o layout.</p>
          <div className="overflow-x-auto pb-2">
            <div className="flex min-w-max gap-3">
              {columns.map((col) => {
                const items = filtered.filter((r) => r.demand.status === col.id);
                return (
                  <section
                    key={col.id}
                    data-testid={`kanban-col-${col.id}`}
                    className={cn("flex w-[280px] shrink-0 flex-col rounded-xl border bg-muted/30 transition-colors", dragOver === col.id && "border-primary bg-primary/5 ring-2 ring-primary/20")}
                    onDragEnter={() => setDragOver(col.id)}
                    onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOver(null); }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); const id = dragId || e.dataTransfer.getData("text/plain"); if (id) move(id, col.id); setDragId(null); setDragOver(null); }}
                  >
                    <header className="flex items-center gap-2 border-b px-3 py-2.5">
                      <span className={cn("size-2 rounded-full", statusMeta[col.id].dot)} />
                      <h2 className="text-sm font-semibold">{col.label}</h2>
                      <Badge variant="secondary" className="ml-auto rounded-full">{items.length}</Badge>
                    </header>
                    <div className="flex min-h-[360px] flex-1 flex-col gap-2 p-2">
                      {items.map(({ demand, project, assignee, milestone }) => (
                        <div
                          key={demand.id}
                          data-testid={`demand-card-${demand.id}`}
                          draggable
                          onDragStart={(e) => { setDragId(demand.id); e.dataTransfer.setData("text/plain", demand.id); }}
                          onDragEnd={() => { setDragId(null); setDragOver(null); }}
                          className={cn("rounded-lg border bg-card p-3 shadow-sm transition hover:border-foreground/20 hover:shadow-md cursor-grab active:cursor-grabbing", dragId === demand.id && "opacity-50")}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide", typeMeta[demand.type]?.className ?? "bg-muted text-muted-foreground")}>{typeMeta[demand.type]?.abbr ?? demand.type}</span>
                            <span className="font-mono text-[10px] text-muted-foreground">{demandKey(demand.id)}</span>
                          </div>
                          <Link href={`/demands/${demand.id}`} className="mt-2 block text-sm font-medium leading-snug hover:text-primary">{demand.title}</Link>
                          <div className="mt-3 flex flex-wrap items-center gap-1.5">
                            <span className="max-w-full truncate rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{project?.name ?? "Sem projeto"}</span>
                            <span className="max-w-full truncate rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{assignee ? `Resp.: ${assignee.name}` : "Sem responsável"}</span>
                            <span className="max-w-full truncate rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{milestone?.name ?? "Sem milestone"}</span>
                            <span className={cn("inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium", priorityMeta[demand.priority]?.className ?? "bg-muted text-muted-foreground")}>
                              <span className="size-1.5 rounded-full bg-current" />{priorityLabel(demand.priority)}
                            </span>
                          </div>
                          <div className="mt-3 flex items-center justify-between border-t pt-2 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1"><CalendarDays className="size-3" />{demand.dueDate ? formatDate(demand.dueDate) : "Sem prazo"}</span>
                            {overdue(demand.dueDate, demand.status) ? <span className="font-semibold text-destructive">Atrasada</span> : <span>Atualizada {formatDate(demand.updatedAt)}</span>}
                          </div>
                        </div>
                      ))}
                      {items.length === 0 ? <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">Solte demandas aqui</div> : null}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
