import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getQaExecutionById } from "@/modules/qa/service";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { createBugFromExecutionAction } from "@/modules/qa/actions";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { CreateBugFromExecution } from "@/components/qa/create-bug-from-execution";
import { formatDateTime } from "@/lib/dates";

export default async function QaExecutionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getQaExecutionById(id);
  if (!data) notFound();
  const { execution, case: c, plan, suite, project, demand } = data;
  const attachments = await listAttachments("test_result", execution.id);
  const canCreate = execution.result === "REPROVADO" && !execution.demandId;
  const bugTitle = `[BUG][QA] ${c?.code ?? "Caso"} - ${c?.title ?? "Falha"}`;
  const bugDescription = `Origem QA\nProjeto: ${project?.name ?? "—"}\nPlano: ${plan?.name ?? "—"}\nSuíte: ${suite?.name ?? "—"}\nCaso: ${c?.code ?? "—"} - ${c?.title ?? "—"}\nExecução: ${execution.id}\nResultado: ${execution.result}\nData: ${formatDateTime(execution.executedAt)}\nAmbiente: ${execution.environment ?? "—"}\nPlataforma: ${execution.platform}\nVersão: ${execution.testedVersion ?? "—"}\nBranch: ${execution.gitBranch ?? "—"}\n\nObservações:\n${execution.observations ?? "—"}`;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div><div className="flex items-center gap-2"><h1 className="text-2xl font-semibold tracking-tight">Execução {execution.id.slice(0, 8)}</h1><Badge variant={execution.result === "REPROVADO" ? "destructive" : "secondary"}>{execution.result}</Badge></div><p className="text-sm text-muted-foreground">{c ? <Link href={`/qa/cases/${c.id}`} className="hover:underline">{c.code} — {c.title}</Link> : "—"}</p></div>
        {demand ? <Link href={`/demands/${demand.id}`} className="text-sm underline">Bug: {demand.title}</Link> : null}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Contexto</CardTitle></CardHeader><CardContent className="text-sm space-y-1"><div><span className="text-muted-foreground">Projeto: </span>{project?.name ?? "—"}</div><div><span className="text-muted-foreground">Plano: </span>{plan ? <Link href={`/qa/plans/${plan.id}`} className="hover:underline">{plan.name}</Link> : "—"}</div><div><span className="text-muted-foreground">Suíte: </span>{suite?.name ?? "—"}</div><div><span className="text-muted-foreground">Executada em: </span>{formatDateTime(execution.executedAt)}</div><div><span className="text-muted-foreground">Versão: </span>{execution.testedVersion || "—"}</div><div><span className="text-muted-foreground">Branch: </span>{execution.gitBranch || "—"}</div><div><span className="text-muted-foreground">Ambiente: </span>{execution.environment || "—"}</div><div><span className="text-muted-foreground">Plataforma: </span>{execution.platform}</div></CardContent></Card>
        <Card><CardHeader><CardTitle>Observações</CardTitle></CardHeader><CardContent className="text-sm whitespace-pre-wrap">{execution.observations || "—"}</CardContent></Card>
      </div>

      <CreateBugFromExecution executionId={execution.id} defaultTitle={bugTitle} defaultDescription={bugDescription} canCreate={canCreate} existingDemandId={execution.demandId} action={createBugFromExecutionAction} />

      <AttachmentsPanel entityType="test_result" entityId={execution.id} attachments={attachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />
    </div>
  );
}
