import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { QaRunForm } from "@/components/qa/qa-run-form";
import { getQaPlanById, listQaProjectVersions, listQaRuns } from "@/modules/qa/service";
import { createQaRunAction, createQaSuiteAction, deleteQaPlanAction, deleteQaSuiteAction, updateQaSuiteAction } from "@/modules/qa/actions";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { formatDate, formatDateTime } from "@/lib/dates";

export default async function QaPlanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getQaPlanById(id);
  if (!data) notFound();
  const { plan, project, suites, cases } = data;
  const [runs, versions, attachments] = await Promise.all([
    listQaRuns({ planId: plan.id }),
    listQaProjectVersions(plan.projectId),
    listAttachments("qa_plan", plan.id),
  ]);
  const delPlan = deleteQaPlanAction.bind(null, plan.id);
  const createSuite = createQaSuiteAction.bind(null, plan.id);
  const executeBatch = createQaRunAction.bind(null, plan.id);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div><div className="flex items-center gap-2"><h1 className="text-2xl font-semibold tracking-tight">{plan.name}</h1><Badge variant="outline">{plan.status}</Badge></div><p className="text-sm text-muted-foreground">{project ? <Link href={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : "—"} · Atualizado {formatDate(plan.updatedAt)}</p></div>
        <div className="flex gap-2"><Button variant="outline" render={<Link href={`/qa/plans/${plan.id}/edit`} />}><Pencil className="size-4" />Editar</Button><ConfirmDeleteForm action={delPlan} title="Excluir plano de QA?" itemLabel={plan.name} description="Suítes, casos, execuções e anexos do plano serão removidos." variant="destructive" size="default" /></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Detalhes</CardTitle></CardHeader><CardContent className="space-y-2 text-sm"><div><span className="text-muted-foreground">Descrição: </span><div className="whitespace-pre-wrap">{plan.description || "—"}</div></div><div><span className="text-muted-foreground">Objetivo: </span><div className="whitespace-pre-wrap">{plan.objective || "—"}</div></div><div><span className="text-muted-foreground">Escopo: </span><div className="whitespace-pre-wrap">{plan.scope || "—"}</div></div><div><span className="text-muted-foreground">Pré-condições: </span><div className="whitespace-pre-wrap">{plan.preconditions || "—"}</div></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Nova suíte</CardTitle></CardHeader><CardContent><form action={createSuite} className="space-y-2"><Input name="name" placeholder="Nome da suíte" data-testid="suite-name" required /><Textarea name="description" placeholder="Descrição" /><Input name="sortOrder" type="number" defaultValue={suites.length} /><Button type="submit" data-testid="suite-submit">Adicionar suíte</Button></form></CardContent></Card>
      </div>

      <Card><CardHeader><CardTitle>Executar lote / suíte</CardTitle></CardHeader><CardContent><QaRunForm action={executeBatch} suites={suites} versions={versions.map((v) => ({ id: v.id, name: v.name }))} /></CardContent></Card>

      <Card><CardHeader><CardTitle>Runs do plano</CardTitle></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Nome</TableHead><TableHead>Suíte</TableHead><TableHead>Versão</TableHead><TableHead>Branch</TableHead><TableHead>Casos</TableHead><TableHead>Executados</TableHead><TableHead>Status</TableHead><TableHead>Início</TableHead></TableRow></TableHeader><TableBody>
        {runs.map(({ run, suite, version }) => <TableRow key={run.id}><TableCell className="font-medium">{run.name}</TableCell><TableCell>{suite?.name ?? "Todas"}</TableCell><TableCell>{version?.name ?? run.testedVersion ?? "—"}</TableCell><TableCell>{run.gitBranch || "—"}</TableCell><TableCell>{run.totalCases}</TableCell><TableCell>{run.executedCases}</TableCell><TableCell><Badge variant="outline">{run.status}</Badge></TableCell><TableCell>{formatDateTime(run.startedAt)}</TableCell></TableRow>)}
        {runs.length === 0 && <TableRow><TableCell colSpan={8} className="text-muted-foreground">Nenhuma execução em lote.</TableCell></TableRow>}
      </TableBody></Table></CardContent></Card>

      <AttachmentsPanel entityType="qa_plan" entityId={plan.id} attachments={attachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />

      <Card><CardHeader><CardTitle>Suítes</CardTitle></CardHeader><CardContent className="space-y-3">
        {suites.map((s) => {
          const update = updateQaSuiteAction.bind(null, s.id, plan.id);
          const del = deleteQaSuiteAction.bind(null, s.id, plan.id);
          const suiteCases = cases.filter((c) => c.case.suiteId === s.id);
          return <div key={s.id} className="border rounded-md p-3 space-y-2"><form action={update} className="grid gap-2 md:grid-cols-[1fr_2fr_100px_auto_auto]"><Input name="name" defaultValue={s.name} /><Input name="description" defaultValue={s.description ?? ""} /><Input name="sortOrder" type="number" defaultValue={s.sortOrder} /><Button type="submit" size="sm" variant="secondary">Salvar</Button><ConfirmDeleteForm action={del} title="Excluir suíte?" itemLabel={s.name} description="Os casos da suíte serão removidos." triggerLabel="Excluir" /></form><div className="text-xs text-muted-foreground">{suiteCases.length} caso(s): {suiteCases.map((c) => c.case.code).join(", ") || "—"}</div></div>;
        })}
        {suites.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma suíte.</p>}
      </CardContent></Card>

      <Card><CardHeader className="flex flex-row items-center justify-between"><CardTitle>Casos do plano</CardTitle><Button size="sm" render={<Link href={`/qa/cases/new?planId=${plan.id}&projectId=${plan.projectId}`} />}>Novo caso</Button></CardHeader><CardContent><Table><TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Título</TableHead><TableHead>Suíte</TableHead><TableHead>Prioridade</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>
        {cases.map(({ case: c, suite }) => <TableRow key={c.id}><TableCell><Link href={`/qa/cases/${c.id}`} className="hover:underline">{c.code}</Link></TableCell><TableCell>{c.title}</TableCell><TableCell>{suite?.name ?? "—"}</TableCell><TableCell>{c.priority}</TableCell><TableCell>{c.status}</TableCell></TableRow>)}
        {cases.length === 0 && <TableRow><TableCell colSpan={5} className="text-muted-foreground">Nenhum caso.</TableCell></TableRow>}
      </TableBody></Table></CardContent></Card>
    </div>
  );
}
