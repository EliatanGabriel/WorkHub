import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormSelect } from "@/components/shared/form-select";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { getDemandById } from "@/modules/demands/service";
import { updateDemandAction, deleteDemandAction } from "@/modules/demands/actions";
import { listProjects } from "@/modules/projects/service";
import { listUsers } from "@/lib/users";
import { listWorkflowStages } from "@/modules/workflows/service";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { DEMAND_TYPE_LABELS } from "@/lib/demands";
import { formatDate } from "@/lib/dates";

const STATUS_OPTIONS = [
  { value: "BACKLOG", label: "Backlog" },
  { value: "A_FAZER", label: "A fazer" },
  { value: "EM_ANDAMENTO", label: "Em andamento" },
  { value: "EM_REVISAO", label: "Em revisão" },
  { value: "CONCLUIDA", label: "Concluída" },
  { value: "CANCELADA", label: "Cancelada" },
];
const PRIORITY_OPTIONS = [
  { value: "URGENTE", label: "Urgente" },
  { value: "CRITICA", label: "Crítica" },
  { value: "ALTA", label: "Alta" },
  { value: "MEDIA", label: "Média" },
  { value: "BAIXA", label: "Baixa" },
];

export default async function DemandDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<{ error?: string; saved?: string }>;
}) {
  const { id } = await params;
  const sp = (await searchParams) ?? {};
  const data = await getDemandById(id);
  if (!data) notFound();
  const { demand, project, assignee, milestone, checklists } = data;
  if (demand.type === "BUG") redirect(`/bugs/${demand.id}`);

  const [projects, users, globalStages, projectStages, attachments] = await Promise.all([
    listProjects(),
    listUsers(),
    listWorkflowStages({ entityType: "DEMAND" }).catch(() => []),
    demand.projectId ? listWorkflowStages({ projectId: demand.projectId, entityType: "DEMAND" }).catch(() => []) : Promise.resolve([]),
    listAttachments("demand", demand.id).catch(() => []),
  ]);
  const stages = projectStages.length ? projectStages : globalStages;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{demand.title}</h1>
            <Badge variant="outline">{DEMAND_TYPE_LABELS[demand.type] ?? demand.type}</Badge>
            <Badge variant="secondary">{STATUS_OPTIONS.find((o) => o.value === demand.status)?.label ?? demand.status}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {project ? <Link href={`/projects/${project.id}`} className="hover:underline">{project.name}</Link> : "Sem projeto"}
            {milestone ? ` · Marco: ${milestone.name}` : ""} · Atualizado em {formatDate(demand.updatedAt)}
          </p>
        </div>
        <ConfirmDeleteForm action={deleteDemandAction.bind(null, demand.id)} title="Excluir demanda?" itemLabel={demand.title} />
      </div>

      {sp.error ? <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">{decodeURIComponent(sp.error)}</p> : null}
      {sp.saved ? <p role="status" className="rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-sm">{decodeURIComponent(sp.saved)}</p> : null}

      <Card>
        <CardHeader><CardTitle>Detalhes</CardTitle></CardHeader>
        <CardContent>
          <form action={updateDemandAction.bind(null, demand.id)} className="space-y-4">
            <input type="hidden" name="type" value={demand.type} />
            <label className="block space-y-1.5">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Título</span>
              <Input name="title" defaultValue={demand.title} required minLength={3} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Descrição</span>
              <Textarea name="description" defaultValue={demand.description ?? ""} rows={4} />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Status</span>
                <FormSelect name="status" defaultValue={demand.status} ariaLabel="Status" options={STATUS_OPTIONS} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Prioridade</span>
                <FormSelect name="priority" defaultValue={demand.priority} ariaLabel="Prioridade" options={PRIORITY_OPTIONS} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Projeto</span>
                <FormSelect name="projectId" defaultValue={demand.projectId ?? ""} ariaLabel="Projeto" options={[{ value: "", label: "Sem projeto" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Responsável</span>
                <FormSelect name="assigneeId" defaultValue={demand.assigneeId ?? ""} ariaLabel="Responsável" options={[{ value: "", label: "Sem responsável" }, ...users.map((u) => ({ value: u.id, label: u.name }))]} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Etapa do workflow</span>
                <FormSelect name="workflowStageId" defaultValue={demand.workflowStageId ?? ""} ariaLabel="Etapa do workflow" options={[{ value: "", label: "Sem etapa" }, ...stages.map(({ stage }) => ({ value: stage.id, label: stage.name }))]} />
              </label>
              <label className="block space-y-1.5">
                <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Prazo</span>
                <Input name="dueDate" type="date" defaultValue={demand.dueDate ? demand.dueDate.toISOString().slice(0, 10) : ""} />
              </label>
            </div>
            <label className="block space-y-1.5">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Critérios de aceite</span>
              <Textarea name="acceptanceCriteria" defaultValue={demand.acceptanceCriteria ?? ""} rows={3} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[11px] font-medium tracking-wide text-muted-foreground">Notas técnicas</span>
              <Textarea name="technicalNotes" defaultValue={demand.technicalNotes ?? ""} rows={3} />
            </label>
            <div className="flex justify-end">
              <Button type="submit">Salvar demanda</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {checklists.length ? (
        <Card>
          <CardHeader><CardTitle>Checklist</CardTitle></CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            {checklists.map((item: { id: string; title: string; done: boolean }) => (
              <div key={item.id}>{item.done ? "☑" : "☐"} {item.title}</div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <AttachmentsPanel entityType="demand" entityId={demand.id} attachments={attachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />
      <p className="text-xs text-muted-foreground">
        Responsável atual: {assignee?.name ?? "—"} · Criada por {demand.createdById ?? "—"}
      </p>
    </div>
  );
}
