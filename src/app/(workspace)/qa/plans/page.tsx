import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/shared/form-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { listQaPlans } from "@/modules/qa/service";
import { listProjects } from "@/modules/projects/service";
import { formatDate } from "@/lib/dates";

export default async function QaPlansPage({ searchParams }: { searchParams: Promise<{ projectId?: string }> }) {
  const sp = await searchParams;
  const [rows, projects] = await Promise.all([listQaPlans({ projectId: sp.projectId }), listProjects()]);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4"><div><h1 className="text-2xl font-semibold tracking-tight">Planos de teste</h1><p className="text-sm text-muted-foreground">Planos vinculados a projetos.</p></div><Button render={<Link href="/qa/plans/new" />}><Plus className="size-4" />Novo plano</Button></div>
      <Card><CardContent className="pt-6"><form className="flex gap-3 items-end"><div className="space-y-1"><label className="text-xs text-muted-foreground">Projeto</label><FormSelect name="projectId" defaultValue={sp.projectId ?? ""} ariaLabel="Projeto" triggerClassName="h-9 w-48" options={[{ value: "", label: "Todos" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} /></div><Button type="submit" variant="secondary">Filtrar</Button></form></CardContent></Card>
      <Card><CardHeader><CardTitle>Planos</CardTitle></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Projeto</TableHead><TableHead>Status</TableHead><TableHead>Atualizado</TableHead></TableRow></TableHeader><TableBody>
        {rows.map(({ plan, project }) => <TableRow key={plan.id}><TableCell className="font-medium"><Link href={`/qa/plans/${plan.id}`} className="hover:underline">{plan.name}</Link></TableCell><TableCell>{project?.name ?? "—"}</TableCell><TableCell><Badge variant="outline">{plan.status}</Badge></TableCell><TableCell>{formatDate(plan.updatedAt)}</TableCell></TableRow>)}
        {rows.length === 0 && <TableRow><TableCell colSpan={4} className="text-muted-foreground">Nenhum plano.</TableCell></TableRow>}
      </TableBody></Table></CardContent></Card>
    </div>
  );
}
