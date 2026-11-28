import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getQaCaseById } from "@/modules/qa/service";
import { formatDateTime } from "@/lib/dates";

export default async function QaCaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getQaCaseById(id);
  if (!data) notFound();
  const { case: c, plan, suite, project, executions } = data;
  const steps = Array.isArray(c.steps) ? c.steps : [];
  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div><div className="flex items-center gap-2 flex-wrap"><h1 className="text-2xl font-semibold tracking-tight">{c.code} — {c.title}</h1><Badge variant="outline">{c.status}</Badge><Badge>{c.priority}</Badge></div><p className="text-sm text-muted-foreground">{project?.name ?? "—"} / {plan ? <Link href={`/qa/plans/${plan.id}`} className="hover:underline">{plan.name}</Link> : "—"} {suite ? `/ ${suite.name}` : ""}</p></div>
        <div className="flex gap-2"><Button variant="outline" render={<Link href={`/qa/cases/${c.id}/edit`} />}><Pencil className="size-4" />Editar</Button><Button render={<Link href={`/qa/cases/${c.id}/execute`} />}>Executar</Button></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Detalhes</CardTitle></CardHeader><CardContent className="space-y-2 text-sm"><div><span className="text-muted-foreground">Descrição: </span><div className="whitespace-pre-wrap">{c.description || "—"}</div></div><div><span className="text-muted-foreground">Pré-condições: </span><div className="whitespace-pre-wrap">{c.preconditions || "—"}</div></div><div><span className="text-muted-foreground">Resultado esperado: </span><div className="whitespace-pre-wrap">{c.expectedResult || "—"}</div></div><div><span className="text-muted-foreground">Categoria: </span>{c.category || "—"}</div></CardContent></Card>
        <Card><CardHeader><CardTitle>Passos</CardTitle></CardHeader><CardContent className="space-y-2">{steps.map((s: { order?: number; action?: string; expected?: string }, i: number) => <div key={i} className="border rounded-md p-2 text-sm"><div className="font-medium">#{s.order ?? i + 1} {s.action}</div>{s.expected ? <div className="text-muted-foreground">Esperado: {s.expected}</div> : null}</div>)}{steps.length === 0 && <p className="text-sm text-muted-foreground">Sem passos.</p>}</CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Histórico de execuções</CardTitle></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Resultado</TableHead><TableHead>Ambiente</TableHead><TableHead>Plataforma</TableHead><TableHead>Bug</TableHead></TableRow></TableHeader><TableBody>
        {executions.map(({ execution, demand }) => <TableRow key={execution.id}><TableCell><Link href={`/qa/executions/${execution.id}`} className="hover:underline">{formatDateTime(execution.executedAt)}</Link></TableCell><TableCell>{execution.result}</TableCell><TableCell>{execution.environment || "—"}</TableCell><TableCell>{execution.platform}</TableCell><TableCell>{demand ? <Link href={`/demands/${demand.id}`} className="hover:underline">{demand.title}</Link> : "—"}</TableCell></TableRow>)}
        {executions.length === 0 && <TableRow><TableCell colSpan={5} className="text-muted-foreground">Nenhuma execução.</TableCell></TableRow>}
      </TableBody></Table></CardContent></Card>
    </div>
  );
}
