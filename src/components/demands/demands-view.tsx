"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, List, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/dates";
import { moveDemandStatusAction } from "@/modules/demands/actions";

type Row = {
  demand: { id: string; title: string; type: string; priority: string; status: string; dueDate: Date | null; updatedAt: Date; projectId: string | null };
  project: { id: string; name: string } | null;
};

const columns = [
  { id: "BACKLOG", label: "Backlog" }, { id: "A_FAZER", label: "A fazer" }, { id: "EM_ANDAMENTO", label: "Em andamento" },
  { id: "EM_REVISAO", label: "Em revisão" }, { id: "CONCLUIDA", label: "Concluída" }, { id: "CANCELADA", label: "Cancelada" },
] as const;
const priorityVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = { BAIXA: "secondary", MEDIA: "outline", ALTA: "default", CRITICA: "destructive" };

export function DemandsView({ rows, projects }: { rows: Row[]; projects: { id: string; name: string }[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [q, setQ] = useState("");
  const [projectId, setProjectId] = useState(() => searchParams.get("projectId") ?? "all");
  const [type, setType] = useState("all");
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("updated_desc");
  const [dragId, setDragId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const urlProjectId = searchParams.get("projectId") ?? "all";
  const effectiveProjectId = urlProjectId !== "all" ? urlProjectId : projectId;

  const filtered = useMemo(() => {
    let data = [...rows];
    if (q) data = data.filter((r) => r.demand.title.toLowerCase().includes(q.toLowerCase()));
    if (effectiveProjectId !== "all") data = data.filter((r) => r.demand.projectId === effectiveProjectId || r.project?.id === effectiveProjectId);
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
  }, [rows, q, effectiveProjectId, type, priority, status, sort]);

  function move(id: string, nextStatus: string) {
    const current = rows.find((r) => r.demand.id === id)?.demand.status;
    if (!current || current === nextStatus) return;
    startTransition(async () => { await moveDemandStatusAction(id, nextStatus); });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative"><Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" /><Input className="pl-8 w-56" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select value={effectiveProjectId} onValueChange={(v) => { const next = v ?? "all"; setProjectId(next); router.replace(next === "all" ? "/demands" : `/demands?projectId=${next}`); }}><SelectTrigger className="w-44"><SelectValue placeholder="Projeto" /></SelectTrigger><SelectContent><SelectItem value="all">Todos projetos</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
        <Select value={type} onValueChange={(v) => setType(v ?? "all")}><SelectTrigger className="w-36"><SelectValue placeholder="Tipo" /></SelectTrigger><SelectContent><SelectItem value="all">Todos tipos</SelectItem><SelectItem value="BUG">Bug</SelectItem><SelectItem value="MELHORIA">Melhoria</SelectItem><SelectItem value="IMPLEMENTACAO">Implementação</SelectItem><SelectItem value="TAREFA">Tarefa</SelectItem></SelectContent></Select>
        <Select value={priority} onValueChange={(v) => setPriority(v ?? "all")}><SelectTrigger className="w-36"><SelectValue placeholder="Prioridade" /></SelectTrigger><SelectContent><SelectItem value="all">Todas prioridades</SelectItem><SelectItem value="BAIXA">Baixa</SelectItem><SelectItem value="MEDIA">Média</SelectItem><SelectItem value="ALTA">Alta</SelectItem><SelectItem value="CRITICA">Crítica</SelectItem></SelectContent></Select>
        <Select value={status} onValueChange={(v) => setStatus(v ?? "all")}><SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">Todos status</SelectItem>{columns.map((c) => <SelectItem key={c.id} value={c.id}>{c.label}</SelectItem>)}</SelectContent></Select>
        <Select value={sort} onValueChange={(v) => setSort(v ?? "updated_desc")}><SelectTrigger className="w-44"><SelectValue placeholder="Ordenar" /></SelectTrigger><SelectContent><SelectItem value="updated_desc">Atualização recente</SelectItem><SelectItem value="updated_asc">Atualização antiga</SelectItem><SelectItem value="due_asc">Prazo próximo</SelectItem><SelectItem value="due_desc">Prazo distante</SelectItem><SelectItem value="priority_desc">Prioridade</SelectItem></SelectContent></Select>
        <div className="ml-auto flex gap-1">
          <Button variant={view === "kanban" ? "default" : "outline"} size="icon" onClick={() => setView("kanban")}><LayoutGrid className="size-4" /></Button>
          <Button variant={view === "list" ? "default" : "outline"} size="icon" onClick={() => setView("list")}><List className="size-4" /></Button>
        </div>
      </div>

      {view === "list" ? (
        <Card><CardContent className="pt-6"><Table>
          <TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Projeto</TableHead><TableHead>Tipo</TableHead><TableHead>Prioridade</TableHead><TableHead>Status</TableHead><TableHead>Prazo</TableHead></TableRow></TableHeader>
          <TableBody>
            {filtered.map(({ demand, project }) => (
              <TableRow key={demand.id}>
                <TableCell className="font-medium"><Link href={`/demands/${demand.id}`} className="hover:underline">{demand.title}</Link></TableCell>
                <TableCell>{project?.name ?? "—"}</TableCell><TableCell><Badge variant="outline">{demand.type}</Badge></TableCell>
                <TableCell><Badge variant={priorityVariant[demand.priority] ?? "outline"}>{demand.priority}</Badge></TableCell>
                <TableCell>{demand.status}</TableCell><TableCell>{formatDate(demand.dueDate)}</TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhuma demanda.</TableCell></TableRow>}
          </TableBody>
        </Table></CardContent></Card>
      ) : (
        <div className="grid gap-4 xl:grid-cols-6 lg:grid-cols-3 md:grid-cols-2">
          {columns.map((col) => {
            const items = filtered.filter((r) => r.demand.status === col.id);
            return (
              <Card key={col.id} data-testid={`kanban-col-${col.id}`} className="min-h-40" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const id = dragId || e.dataTransfer.getData("text/plain"); if (id) move(id, col.id); setDragId(null); }}>
                <CardHeader className="pb-3"><CardTitle className="text-sm font-medium flex items-center justify-between">{col.label}<Badge variant="secondary">{items.length}</Badge></CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {items.map(({ demand, project }) => (
                    <div key={demand.id} data-testid={`demand-card-${demand.id}`} draggable onDragStart={(e) => { setDragId(demand.id); e.dataTransfer.setData("text/plain", demand.id); }} className="rounded-md border p-3 space-y-2 bg-card cursor-grab active:cursor-grabbing">
                      <Link href={`/demands/${demand.id}`} className="font-medium text-sm hover:underline block">{demand.title}</Link>
                      <div className="flex flex-wrap gap-1"><Badge variant="outline">{demand.type}</Badge><Badge variant={priorityVariant[demand.priority] ?? "outline"}>{demand.priority}</Badge></div>
                      <div className="text-xs text-muted-foreground">{project?.name ?? "Sem projeto"}</div>
                    </div>
                  ))}
                  {items.length === 0 && <p className="text-xs text-muted-foreground">Vazio</p>}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {pending && <p className="text-xs text-muted-foreground">Atualizando...</p>}
    </div>
  );
}
