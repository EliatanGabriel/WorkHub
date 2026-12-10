import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getProjectById, listMilestoneDetails, listProjectLinks, migrateLegacyProjectLinks } from "@/modules/projects/service";
import { archiveProjectAction, createMilestoneAction, createProjectLinkAction, deleteMilestoneAction, deleteProjectLinkAction, updateMilestoneAction } from "@/modules/projects/actions";
import { MilestoneManager } from "@/components/projects/milestone-manager";
import { ProjectLinksPanel } from "@/components/projects/project-links-panel";
import { listDemands } from "@/modules/demands/service";
import { listBugs } from "@/modules/bugs/service";
import { SeverityBadge, PriorityBadge, StatusBadge } from "@/components/bugs/bug-badges";
import { listTasks } from "@/modules/tasks/service";
import { listIdeas } from "@/modules/ideas/service";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { formatDate } from "@/lib/dates";

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) notFound();
  await migrateLegacyProjectLinks(project.id, [project.link1, project.link2, project.link3]).catch(() => []);
  const [projectAttachments, relatedDemands, relatedTasks, relatedIdeas, milestones, projectLinks, relatedBugs] = await Promise.all([
    listAttachments("project", project.id),
    listDemands({ projectId: project.id }),
    listTasks({ projectId: project.id, sort: "due_asc" }),
    listIdeas({ projectId: project.id }),
    listMilestoneDetails(project.id),
    listProjectLinks(project.id).catch(() => []),
    listBugs({ projectId: project.id, sort: "created_desc" }).catch(() => []),
  ]);
  const demandSummary = relatedDemands.reduce((acc, { demand }) => {
    acc.total += 1;
    if (!["CONCLUIDA", "CANCELADA"].includes(demand.status)) acc.open += 1;
    if (demand.status in acc) (acc as Record<string, number>)[demand.status] += 1;
    return acc;
  }, { BACKLOG: 0, A_FAZER: 0, EM_ANDAMENTO: 0, EM_REVISAO: 0, CONCLUIDA: 0, CANCELADA: 0, total: 0, open: 0 });
  const archive = archiveProjectAction.bind(null, project.id);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap"><h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1><Badge variant="secondary">{{not_started:"Não iniciado",active:"Em andamento",paused:"Pausado",completed:"Concluído",archived:"Arquivado"}[project.status] ?? project.status}</Badge></div>
          <p className="text-sm text-muted-foreground">{project.identifier}{project.category ? ` · ${project.category}` : ""}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link href={`/projects/${project.id}/edit`} />}><Pencil className="size-4" />Editar</Button>
          <form action={archive}><Button type="submit" variant="secondary"><Archive className="size-4" />Arquivar</Button></form>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardHeader><CardTitle>Detalhes</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
          <div><span className="text-muted-foreground">Descrição: </span>{project.description || "—"}</div>
          <div><span className="text-muted-foreground">Categoria: </span>{project.category || "—"}</div>
          <div><span className="text-muted-foreground">Tecnologias: </span>{(project.technologies as string[] | null)?.join(", ") || "—"}</div>
          <div><span className="text-muted-foreground">Início: </span>{formatDate(project.startDate)}</div>
          <div><span className="text-muted-foreground">Prazo: </span>{formatDate(project.endDate)}</div>
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Resumo</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
          <div><span className="text-muted-foreground">Links cadastrados: </span>{projectLinks.length}</div>
          <div><span className="text-muted-foreground">Repositório: </span>{projectLinks.find((l) => l.type === "REPO")?.label ?? "—"}</div>
          <div><span className="text-muted-foreground">Deploy: </span>{projectLinks.find((l) => l.type === "DEPLOY")?.label ?? "—"}</div>
          <div><span className="text-muted-foreground">Documentação: </span>{projectLinks.find((l) => l.type === "DOCS")?.label ?? "—"}</div>
        </CardContent></Card>
      </div>
      <ProjectLinksPanel
        projectId={project.id}
        links={projectLinks.map((link) => ({ id: link.id, type: link.type, label: link.label, url: link.url }))}
        createAction={createProjectLinkAction}
        deleteAction={deleteProjectLinkAction}
      />
      {project.notes ? <Card><CardHeader><CardTitle>Observações</CardTitle></CardHeader><CardContent className="text-sm whitespace-pre-wrap">{project.notes}</CardContent></Card> : null}
      <AttachmentsPanel entityType="project" entityId={project.id} attachments={projectAttachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />

      {/* Bugs do projeto */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">Bugs do projeto <span className="text-sm font-normal text-muted-foreground">({relatedBugs.length})</span></h2>
          <Link href={`/bugs?projectId=${project.id}`} className="text-xs font-medium text-primary hover:underline">Ver todos</Link>
        </div>
        {relatedBugs.length === 0 ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground pt-8">Nenhum bug registrado para este projeto.</CardContent></Card> : (
          <Card><CardContent className="pt-4"><div className="overflow-x-auto"><Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="text-xs">Bug</TableHead><TableHead className="text-xs">Severidade</TableHead><TableHead className="text-xs">Prioridade</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs">Atualizado</TableHead></TableRow></TableHeader>
            <TableBody>{relatedBugs.slice(0, 50).map(({ demand }) => (
              <TableRow key={demand.id}>
                <TableCell className="max-w-[320px]"><Link href={`/bugs/${demand.id}`} className="font-medium hover:underline">{demand.title}</Link></TableCell>
                <TableCell><SeverityBadge severity={demand.severity} /></TableCell>
                <TableCell><PriorityBadge priority={demand.priority} /></TableCell>
                <TableCell><StatusBadge status={demand.status} /></TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(demand.updatedAt)}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table></div></CardContent></Card>
        )}
      </section>
      <MilestoneManager projectId={project.id} milestones={milestones} createAction={createMilestoneAction} updateAction={updateMilestoneAction} deleteAction={deleteMilestoneAction} />

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[ ["Abertas", demandSummary.open], ["Backlog", demandSummary.BACKLOG], ["Em andamento", demandSummary.EM_ANDAMENTO], ["Em revisão", demandSummary.EM_REVISAO], ["Concluídas", demandSummary.CONCLUIDA], ["Total", demandSummary.total] ].map(([label, value]) => (
          <Card key={String(label)}><CardContent className="pt-6"><div className="text-2xl font-semibold">{value}</div><p className="text-xs text-muted-foreground">{label}</p></CardContent></Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between"><CardTitle>Demandas relacionadas</CardTitle><Button variant="outline" size="sm" render={<Link href={`/demands?projectId=${project.id}`} />}>Ver no módulo</Button></CardHeader>
        <CardContent><Table><TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Tipo</TableHead><TableHead>Prioridade</TableHead><TableHead>Status</TableHead><TableHead>Prazo</TableHead></TableRow></TableHeader><TableBody>
          {relatedDemands.map(({ demand }) => <TableRow key={demand.id}><TableCell className="font-medium"><Link href={`/demands/${demand.id}`} className="hover:underline">{demand.title}</Link></TableCell><TableCell><Badge variant="outline">{demand.type}</Badge></TableCell><TableCell>{demand.priority}</TableCell><TableCell>{demand.status}</TableCell><TableCell>{formatDate(demand.dueDate)}</TableCell></TableRow>)}
          {relatedDemands.length === 0 && <TableRow><TableCell colSpan={5} className="text-muted-foreground">Nenhuma demanda vinculada.</TableCell></TableRow>}
        </TableBody></Table></CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between"><CardTitle>Tarefas relacionadas</CardTitle><Button variant="outline" size="sm" render={<Link href={`/tasks?projectId=${project.id}`} />}>Ver no módulo</Button></CardHeader>
        <CardContent><Table><TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Status</TableHead><TableHead>Prioridade</TableHead><TableHead>Prazo</TableHead></TableRow></TableHeader><TableBody>
          {relatedTasks.map(({ task }) => <TableRow key={task.id}><TableCell className="font-medium"><Link href={`/tasks/${task.id}`} className="hover:underline">{task.title}</Link></TableCell><TableCell>{task.status}</TableCell><TableCell>{task.priority}</TableCell><TableCell>{formatDate(task.dueDate)}</TableCell></TableRow>)}
          {relatedTasks.length === 0 && <TableRow><TableCell colSpan={4} className="text-muted-foreground">Nenhuma tarefa vinculada.</TableCell></TableRow>}
        </TableBody></Table></CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between"><CardTitle>Ideias relacionadas</CardTitle><div className="flex gap-2"><Button variant="outline" size="sm" render={<Link href={`/ideas/new?projectId=${project.id}`} />}>Nova ideia</Button><Button variant="outline" size="sm" render={<Link href={`/ideas?projectId=${project.id}`} />}>Ver no módulo</Button></div></CardHeader>
        <CardContent><Table><TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Status</TableHead><TableHead>Prioridade</TableHead><TableHead>Atualizada</TableHead></TableRow></TableHeader><TableBody>
          {relatedIdeas.map(({ idea }) => <TableRow key={idea.id}><TableCell className="font-medium"><Link href={`/ideas/${idea.id}`} className="hover:underline">{idea.title}</Link></TableCell><TableCell>{idea.status}</TableCell><TableCell>{idea.priority}</TableCell><TableCell>{formatDate(idea.updatedAt)}</TableCell></TableRow>)}
          {relatedIdeas.length === 0 && <TableRow><TableCell colSpan={4} className="text-muted-foreground">Nenhuma ideia vinculada.</TableCell></TableRow>}
        </TableBody></Table></CardContent>
      </Card>
    </div>
  );
}
