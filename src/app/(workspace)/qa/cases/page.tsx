import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/shared/form-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { listQaCases } from "@/modules/qa/service";
import { listProjects } from "@/modules/projects/service";

export default async function QaCasesPage({ searchParams }: { searchParams: Promise<{ projectId?: string }> }) {
  const sp = await searchParams;
  const [rows, projects] = await Promise.all([listQaCases({ projectId: sp.projectId }), listProjects()]);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Casos de teste</h1><p className="text-sm text-muted-foreground">Casos organizados por projeto, plano e suíte.</p></div><Button render={<Link href="/qa/cases/new" />}><Plus className="size-4" />Novo caso</Button></div>
      <Card><CardContent className="pt-6"><form className="flex gap-3 items-end"><div className="space-y-1"><label className="text-xs text-muted-foreground">Projeto</label><FormSelect name="projectId" defaultValue={sp.projectId ?? ""} ariaLabel="Projeto" triggerClassName="h-9 w-48" options={[{ value: "", label: "Todos" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} /></div><Button type="submit" variant="secondary">Filtrar</Button></form></CardContent></Card>
      <Card><CardHeader><CardTitle>Casos</CardTitle></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Título</TableHead><TableHead>Projeto</TableHead><TableHead>Plano</TableHead><TableHead>Suíte</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>
        {rows.map(({ case: c, project, plan, suite }) => <TableRow key={c.id}><TableCell><Link href={`/qa/cases/${c.id}`} className="hover:underline font-medium">{c.code}</Link></TableCell><TableCell>{c.title}</TableCell><TableCell>{project?.name ?? "—"}</TableCell><TableCell>{plan?.name ?? "—"}</TableCell><TableCell>{suite?.name ?? "—"}</TableCell><TableCell><Badge variant="outline">{c.status}</Badge></TableCell></TableRow>)}
        {rows.length === 0 && <TableRow><TableCell colSpan={6} className="text-muted-foreground">Nenhum caso.</TableCell></TableRow>}
      </TableBody></Table></CardContent></Card>
    </div>
  );
}
