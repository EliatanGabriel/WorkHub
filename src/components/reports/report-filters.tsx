"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Project = { id: string; name: string };
export function ReportFilters({ projects }: { projects: Project[] }) {
  const router = useRouter(); const pathname = usePathname(); const sp = useSearchParams();
  function set(key: string, value: string) {
    const next = new URLSearchParams(sp.toString());
    if (!value || value === "all") next.delete(key); else next.set(key, value);
    router.replace(`${pathname}?${next.toString()}`);
  }
  return (
    <div className="grid gap-2 md:grid-cols-6">
      <Input type="date" data-testid="filter-from" defaultValue={sp.get("from") ?? ""} onChange={(e) => set("from", e.target.value ?? "")} aria-label="De" />
      <Input type="date" data-testid="filter-to" defaultValue={sp.get("to") ?? ""} onChange={(e) => set("to", e.target.value ?? "")} aria-label="Até" />
      <Select value={sp.get("projectId") ?? "all"} onValueChange={(v) => set("projectId", v ?? "all")}><SelectTrigger><SelectValue placeholder="Projeto" /></SelectTrigger><SelectContent><SelectItem value="all">Todos projetos</SelectItem>{projects.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select>
      <Select value={sp.get("status") ?? "all"} onValueChange={(v) => set("status", v ?? "all")}><SelectTrigger><SelectValue placeholder="Status" /></SelectTrigger><SelectContent><SelectItem value="all">Todos status</SelectItem>{["BACKLOG","A_FAZER","EM_ANDAMENTO","EM_REVISAO","CONCLUIDA","CANCELADA","active","paused","completed","archived"].map((s)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
      <Select value={sp.get("priority") ?? "all"} onValueChange={(v) => set("priority", v ?? "all")}><SelectTrigger><SelectValue placeholder="Prioridade" /></SelectTrigger><SelectContent><SelectItem value="all">Todas prioridades</SelectItem>{["BAIXA","MEDIA","ALTA","CRITICA"].map((s)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
      <div className="flex gap-2">
        <Select value={sp.get("type") ?? "all"} onValueChange={(v) => set("type", v ?? "all")}><SelectTrigger><SelectValue placeholder="Tipo" /></SelectTrigger><SelectContent><SelectItem value="all">Todos tipos</SelectItem>{["BUG","MELHORIA","IMPLEMENTACAO","TAREFA"].map((s)=><SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent></Select>
        <Button variant="outline" data-testid="filter-clear" onClick={() => router.replace(pathname)}>Limpar</Button>
      </div>
    </div>
  );
}
