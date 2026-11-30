import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { getDemandById } from "@/modules/demands/service";
import { addChecklistItemAction, deleteChecklistItemAction, toggleChecklistItemAction } from "@/modules/demands/actions";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db/client";
import { qaCases, qaExecutions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export default async function DemandDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getDemandById(id);
  if (!data) notFound();
  const { demand, project, assignee, milestone, checklists, history } = data;
  const [demandAttachments, qaOrigin] = await Promise.all([
    listAttachments("demand", demand.id),
    db.select({ execution: qaExecutions, case: qaCases }).from(qaExecutions).leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id)).where(eq(qaExecutions.demandId, demand.id)).limit(1),
  ]);
  const origin = qaOrigin[0];
  const addChecklist = addChecklistItemAction.bind(null, demand.id);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap"><h1 className="text-2xl font-semibold tracking-tight">{demand.title}</h1><Badge variant="outline">{demand.type}</Badge><Badge variant="secondary">{demand.status}</Badge><Badge>{demand.priority}</Badge></div>
          <p className="text-sm text-muted-foreground">{project?.name ?? "Sem projeto"} · Responsável: {assignee?.name ?? "—"} · Milestone: {milestone?.name ?? "—"} · Prazo: {formatDate(demand.dueDate)}</p>
        </div>
        <Button variant="outline" render={<Link href={`/demands/${demand.id}/edit`} />}><Pencil className="size-4" />Editar</Button>
      </div>
      {origin && <Card><CardHeader><CardTitle>Origem QA</CardTitle></CardHeader><CardContent className="text-sm space-y-1"><div><span className="text-muted-foreground">Caso: </span>{origin.case ? <Link href={`/qa/cases/${origin.case.id}`} className="hover:underline">{origin.case.code} — {origin.case.title}</Link> : "—"}</div><div><span className="text-muted-foreground">Execução: </span><Link href={`/qa/executions/${origin.execution.id}`} className="hover:underline">{origin.execution.id}</Link></div><div><span className="text-muted-foreground">Resultado: </span>{origin.execution.result}</div></CardContent></Card>}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>Detalhes</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
          <div><span className="text-muted-foreground">Descrição: </span><div className="whitespace-pre-wrap">{demand.description || "—"}</div></div>
          <div><span className="text-muted-foreground">Critérios de aceite: </span><div className="whitespace-pre-wrap">{demand.acceptanceCriteria || "—"}</div></div>
          <div><span className="text-muted-foreground">Notas técnicas: </span><div className="whitespace-pre-wrap">{demand.technicalNotes || "—"}</div></div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Checklist</CardTitle></CardHeader><CardContent className="space-y-3">
          <form action={addChecklist} className="flex gap-2"><Input name="title" placeholder="Novo item" required /><Button type="submit" size="sm">Adicionar</Button></form>
          <div className="space-y-2">
            {checklists.map((item) => {
              const toggle = toggleChecklistItemAction.bind(null, demand.id, item.id, !item.done);
              const del = deleteChecklistItemAction.bind(null, demand.id, item.id);
              return (
                <div key={item.id} className="flex items-center gap-2 text-sm">
                  <form action={toggle}><button type="submit" title="Marcar/desmarcar" className={`size-4 rounded border ${item.done ? "bg-primary" : ""}`} aria-label="toggle" /></form>
                  <span className={item.done ? "line-through text-muted-foreground flex-1" : "flex-1"}>{item.title}</span>
                  <form action={del}><Button type="submit" variant="ghost" size="icon"><Trash2 className="size-3" /></Button></form>
                </div>
              );
            })}
            {checklists.length === 0 && <p className="text-xs text-muted-foreground">Sem itens.</p>}
          </div>
        </CardContent></Card>
      </div>
      <AttachmentsPanel entityType="demand" entityId={demand.id} attachments={demandAttachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />
      <Card><CardHeader><CardTitle>Histórico</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
        {history.map((h) => <div key={h.id} className="border-b pb-2 last:border-0 last:pb-0"><span className="text-muted-foreground">{formatDate(h.createdAt)}</span> — {h.action}{h.field ? ` (${h.field}: ${h.oldValue ?? ""} → ${h.newValue ?? ""})` : ""}</div>)}
        {history.length === 0 && <p className="text-muted-foreground">Sem histórico.</p>}
      </CardContent></Card>
    </div>
  );
}
