import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Archive } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getProjectById, getProjectActivities, listMilestoneDetails, listProjectLinks, migrateLegacyProjectLinks } from "@/modules/projects/service";
import { archiveProjectAction, createMilestoneAction, createProjectLinkAction, deleteMilestoneAction, deleteProjectLinkAction, updateMilestoneAction } from "@/modules/projects/actions";
import { MilestoneManager } from "@/components/projects/milestone-manager";
import { ProjectLinksPanel } from "@/components/projects/project-links-panel";
import { listDemands } from "@/modules/demands/service";
import { listQaPlans } from "@/modules/qa/service";
import { listReleases } from "@/modules/releases/service";
import { getProjectPlanningBundle } from "@/modules/project-planning/service";
import { getDemandMetrics, getProjectHealth } from "@/modules/metrics/service";
import { listTasks } from "@/modules/tasks/service";
import { listIdeas } from "@/modules/ideas/service";
import { listAttachments } from "@/modules/attachments/service";
import { uploadAttachmentAction, deleteAttachmentAction } from "@/modules/attachments/actions";
import { AttachmentsPanel } from "@/components/shared/attachments-panel";
import { PriorityBadge, SeverityBadge, StatusBadge } from "@/components/bugs/bug-badges";
import { DEMAND_TYPE_LABELS, demandHref } from "@/lib/demands";
import { formatDate } from "@/lib/dates";

const SECTION_LINKS = [
  ["Visão geral", "#visao-geral"],
  ["Planejamento", "#planejamento"],
  ["Tarefas", "#tarefas"],
  ["Demandas", "#demandas"],
  ["QA", "#qa"],
  ["Versões", "#versoes"],
  ["Documentos", "#documentos"],
  ["Atividade", "#atividade"],
] as const;

const STAGE_STATUS_LABELS: Record<string, string> = { PLANEJADA: "Planejada", EM_ANDAMENTO: "Em andamento", CONCLUIDA: "Concluída", CANCELADA: "Cancelada" };

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) notFound();
  await migrateLegacyProjectLinks(project.id, [project.link1, project.link2, project.link3]).catch(() => []);
  const [projectAttachments, relatedTasks, relatedIdeas, milestones, projectLinks, relatedDemands, qaPlans, releases, bundle, demandMetrics, activities, health] = await Promise.all([
    listAttachments("project", project.id),
    listTasks({ projectId: project.id, sort: "due_asc" }),
    listIdeas({ projectId: project.id }),
    listMilestoneDetails(project.id),
    listProjectLinks(project.id).catch(() => []),
    listDemands({ projectId: project.id, sort: "updated_desc" }).catch(() => []),
    listQaPlans({ projectId: project.id }).catch(() => []),
    listReleases(project.id).catch(() => []),
    getProjectPlanningBundle(project.id).catch(() => null),
    getDemandMetrics({ projectId: project.id }).catch(() => null),
    getProjectActivities(project.id, 10).catch(() => []),
    getProjectHealth(project.id).catch(() => null),
  ]);
  const archive = archiveProjectAction.bind(null, project.id);
  const pendingTasks = relatedTasks.filter(({ task }) => task.status === "A_FAZER" || task.status === "EM_ANDAMENTO").length;
  const planningDocs = bundle?.documents ?? [];
  const planningAdrs = bundle?.adrs ?? [];
  const planningStages = bundle?.stages ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap"><h1 className="text-2xl font-semibold tracking-tight">{project.name}</h1><Badge variant="secondary">{{ not_started: "Não iniciado", active: "Em andamento", paused: "Pausado", completed: "Concluído", archived: "Arquivado" }[project.status] ?? project.status}</Badge></div>
          <p className="text-sm text-muted-foreground">{project.identifier}{project.category ? ` · ${project.category}` : ""}{project.projectType ? ` · ${project.projectType}` : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" render={<Link href={`/projects/planning/${project.id}`} />}>Planejamento</Button>
          <Button variant="outline" render={<Link href={`/projects/${project.id}/edit`} />}><Pencil className="size-4" />Editar</Button>
          <form action={archive}><Button type="submit" variant="secondary"><Archive className="size-4" />Arquivar</Button></form>
        </div>
      </div>

      <nav aria-label="Seções do projeto" className="flex flex-wrap gap-1.5">
        {SECTION_LINKS.map(([label, href]) => (
          <a key={href} href={href} className="rounded-full border bg-background px-3 py-1.5 text-xs font-medium hover:bg-muted">{label}</a>
        ))}
      </nav>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Tarefas pendentes</p><p className="mt-1 text-2xl font-semibold">{pendingTasks}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Bugs abertos</p><p className="mt-1 text-2xl font-semibold">{demandMetrics?.openBugs ?? "—"}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Demandas abertas</p><p className="mt-1 text-2xl font-semibold">{demandMetrics?.openDemands ?? "—"}</p></div>
        <div className="rounded-xl border bg-card p-4"><p className="text-xs text-muted-foreground">Planejamento concluído</p><p className="mt-1 text-2xl font-semibold">{bundle?.overview.progress ?? 0}%</p></div>
      </div>

      <section id="visao-geral" className="scroll-mt-24 space-y-4">
        <h2 className="text-base font-semibold">Visão geral</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Card><CardHeader><CardTitle>Detalhes</CardTitle></CardHeader><CardContent className="space-y-2 text-sm">
            <div><span className="text-muted-foreground">Descrição: </span>{project.description || "—"}</div>
            <div><span className="text-muted-foreground">Problema: </span>{project.problem || "—"}</div>
            <div><span className="text-muted-foreground">Objetivo principal: </span>{project.mainObjective || "—"}</div>
            <div><span className="text-muted-foreground">Público-alvo: </span>{project.targetAudience || "—"}</div>
            <div><span className="text-muted-foreground">Tipo de projeto: </span>{project.projectType || "—"}</div>
            <div><span className="text-muted-foreground">Modelo de negócio: </span>{project.businessModel || "—"}</div>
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
            <div><span className="text-muted-foreground">Marcos: </span>{milestones.length}</div>
            <div><span className="text-muted-foreground">Planos de QA: </span>{qaPlans.length}</div>
            <div><span className="text-muted-foreground">Versões: </span>{releases.length}</div>
          </CardContent></Card>
        </div>
        {health ? (
          <Card>
            <CardHeader className="pb-2"><CardTitle>Saúde do projeto</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className={health.level === "healthy" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20" : health.level === "attention" ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" : health.level === "critical" ? "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20" : ""}>
                  {health.level === "healthy" ? "Saudável" : health.level === "attention" ? "Atenção" : health.level === "critical" ? "Crítico" : "Sem dados suficientes"}
                  {health.score !== null ? ` · ${health.score}/100` : ""}
                </Badge>
                <span className="text-xs text-muted-foreground">{health.activityCount} registro(s) relacionado(s) analisado(s)</span>
              </div>
              {health.factors.length ? (
                <ul className="space-y-1">
                  {health.factors.map((factor) => (
                    <li key={factor.key} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span>{factor.label} — <span className="text-muted-foreground">{factor.detail}</span></span>
                      <Badge variant="outline" className="text-[10px]">-{factor.penalty}</Badge>
                    </li>
                  ))}
                </ul>
              ) : health.level === "unknown" ? (
                <p className="text-xs text-muted-foreground">Sem tarefas, demandas, etapas ou execuções vinculadas para avaliar. Isso não significa problema — apenas ausência de dados.</p>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhum fator de risco identificado.</p>
              )}
            </CardContent>
          </Card>
        ) : null}
        <ProjectLinksPanel
          projectId={project.id}
          links={projectLinks.map((link) => ({ id: link.id, type: link.type, label: link.label, url: link.url }))}
          createAction={createProjectLinkAction}
          deleteAction={deleteProjectLinkAction}
        />
        {project.notes ? <Card><CardHeader><CardTitle>Observações</CardTitle></CardHeader><CardContent className="text-sm whitespace-pre-wrap">{project.notes}</CardContent></Card> : null}
      </section>

      <section id="planejamento" className="scroll-mt-24 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Planejamento</h2>
          <Link href={`/projects/planning/${project.id}?tab=schedule`} className="text-xs font-medium text-primary hover:underline">Abrir cronograma do planejamento</Link>
        </div>
        <Card>
          <CardContent className="space-y-3 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progresso do planejamento</span>
              <span className="font-medium">{bundle?.overview.progress ?? 0}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${bundle?.overview.progress ?? 0}%` }} /></div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="outline">{bundle?.features.length ?? 0} funcionalidades</Badge>
              <Badge variant="outline">{planningStages.length} etapas</Badge>
              <Badge variant="outline">{planningDocs.length} documentos</Badge>
              <Badge variant="outline">{planningAdrs.length} ADRs</Badge>
            </div>
            {planningStages.length ? (
              <ul className="space-y-1 text-sm">
                {planningStages.slice(0, 5).map((stage) => (
                  <li key={stage.id} className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{stage.name}</span>
                    <Badge variant="outline">{STAGE_STATUS_LABELS[stage.status] ?? stage.status}</Badge>
                    <span className="text-xs text-muted-foreground">{stage.startDate ? formatDate(stage.startDate) : "—"} → {stage.endDate ? formatDate(stage.endDate) : "—"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma etapa cadastrada. <Link href={`/projects/planning/${project.id}?tab=schedule`} className="text-primary hover:underline">Planejar etapas</Link></p>
            )}
          </CardContent>
        </Card>
        <MilestoneManager projectId={project.id} milestones={milestones} createAction={createMilestoneAction} updateAction={updateMilestoneAction} deleteAction={deleteMilestoneAction} />
      </section>

      <section id="tarefas" className="scroll-mt-24 space-y-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between"><CardTitle>Tarefas relacionadas</CardTitle><Button variant="outline" size="sm" render={<Link href={`/tasks?projectId=${project.id}`} />}>Ver no módulo</Button></CardHeader>
          <CardContent><Table><TableHeader><TableRow><TableHead>Título</TableHead><TableHead>Status</TableHead><TableHead>Prioridade</TableHead><TableHead>Prazo</TableHead></TableRow></TableHeader><TableBody>
            {relatedTasks.map(({ task }) => <TableRow key={task.id}><TableCell className="font-medium"><Link href={`/tasks/${task.id}`} className="hover:underline">{task.title}</Link></TableCell><TableCell>{task.status}</TableCell><TableCell>{task.priority}</TableCell><TableCell>{formatDate(task.dueDate)}</TableCell></TableRow>)}
            {relatedTasks.length === 0 && <TableRow><TableCell colSpan={4} className="text-muted-foreground">Nenhuma tarefa vinculada. <Link href={`/tasks?projectId=${project.id}`} className="text-primary hover:underline">Criar no módulo de tarefas</Link></TableCell></TableRow>}
          </TableBody></Table></CardContent>
        </Card>
      </section>

      <section id="demandas" className="scroll-mt-24 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Demandas do projeto <span className="text-sm font-normal text-muted-foreground">({relatedDemands.length})</span></h2>
          <Link href={`/bugs?projectId=${project.id}`} className="text-xs font-medium text-primary hover:underline">Ver bugs</Link>
        </div>
        {relatedDemands.length === 0 ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Nenhuma demanda registrada para este projeto.</CardContent></Card> : (
          <Card><CardContent className="pt-4"><div className="overflow-x-auto"><Table>
            <TableHeader><TableRow className="hover:bg-transparent"><TableHead className="text-xs">Título</TableHead><TableHead className="text-xs">Tipo</TableHead><TableHead className="text-xs">Severidade</TableHead><TableHead className="text-xs">Prioridade</TableHead><TableHead className="text-xs">Status</TableHead><TableHead className="text-xs">Atualizado</TableHead></TableRow></TableHeader>
            <TableBody>{relatedDemands.slice(0, 50).map(({ demand }) => (
              <TableRow key={demand.id}>
                <TableCell className="max-w-[320px]"><Link href={demandHref(demand)} className="font-medium hover:underline">{demand.title}</Link></TableCell>
                <TableCell><Badge variant="outline">{DEMAND_TYPE_LABELS[demand.type] ?? demand.type}</Badge></TableCell>
                <TableCell>{demand.type === "BUG" ? <SeverityBadge severity={demand.severity} /> : "—"}</TableCell>
                <TableCell><PriorityBadge priority={demand.priority} /></TableCell>
                <TableCell><StatusBadge status={demand.status} /></TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDate(demand.updatedAt)}</TableCell>
              </TableRow>
            ))}</TableBody>
          </Table></div></CardContent></Card>
        )}
      </section>

      <section id="qa" className="scroll-mt-24 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">QA</h2>
          <Link href="/qa" className="text-xs font-medium text-primary hover:underline">Módulo de QA</Link>
        </div>
        {qaPlans.length === 0 ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Nenhum plano de teste para este projeto.</CardContent></Card> : (
          <Card><CardContent className="pt-4"><Table><TableHeader><TableRow><TableHead>Plano</TableHead><TableHead>Status</TableHead><TableHead>Atualizado</TableHead></TableRow></TableHeader><TableBody>
            {qaPlans.map(({ plan }) => <TableRow key={plan.id}><TableCell className="font-medium"><Link href={`/qa/plans/${plan.id}`} className="hover:underline">{plan.name}</Link></TableCell><TableCell><Badge variant="outline">{plan.status}</Badge></TableCell><TableCell>{formatDate(plan.updatedAt)}</TableCell></TableRow>)}
          </TableBody></Table></CardContent></Card>
        )}
      </section>

      <section id="versoes" className="scroll-mt-24 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Versões</h2>
          <Link href="/releases" className="text-xs font-medium text-primary hover:underline">Todas as versões</Link>
        </div>
        {releases.length === 0 ? <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">Nenhuma versão cadastrada para este projeto.</CardContent></Card> : (
          <Card><CardContent className="pt-4"><Table><TableHeader><TableRow><TableHead>Versão</TableHead><TableHead>Status</TableHead><TableHead>Lançamento previsto</TableHead><TableHead>Checklist</TableHead></TableRow></TableHeader><TableBody>
            {releases.map(({ version, checklist }) => <TableRow key={version.id}><TableCell className="font-medium"><Link href={`/releases/${version.id}`} className="hover:underline">{version.number ? `${version.number} — ` : ""}{version.name}</Link></TableCell><TableCell><Badge variant="outline">{version.status}</Badge></TableCell><TableCell>{version.targetDate ? formatDate(version.targetDate) : "—"}</TableCell><TableCell>{checklist.filter((c) => c.done).length}/{checklist.length}</TableCell></TableRow>)}
          </TableBody></Table></CardContent></Card>
        )}
      </section>

      <section id="documentos" className="scroll-mt-24 space-y-3">
        <h2 className="text-base font-semibold">Documentos e decisões</h2>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><CardTitle>Documentos do planejamento</CardTitle></CardHeader><CardContent className="space-y-1.5 text-sm">
            {planningDocs.length ? planningDocs.slice(0, 8).map((doc) => (
              <div key={doc.id} className="flex items-center justify-between gap-2"><Link href={`/projects/planning/${project.id}?tab=documents`} className="truncate font-medium hover:underline">{doc.title}</Link><span className="shrink-0 text-xs text-muted-foreground">{doc.category} · {formatDate(doc.updatedAt)}</span></div>
            )) : <p className="text-muted-foreground">Nenhum documento no planejamento ainda.</p>}
          </CardContent></Card>
          <Card><CardHeader><CardTitle>Decisões técnicas (ADR)</CardTitle></CardHeader><CardContent className="space-y-1.5 text-sm">
            {planningAdrs.length ? planningAdrs.slice(0, 8).map((adr) => (
              <div key={adr.id} className="flex items-center justify-between gap-2"><Link href={`/projects/planning/${project.id}?tab=adr`} className="truncate font-medium hover:underline">{adr.title}</Link><span className="shrink-0 text-xs text-muted-foreground">{formatDate(adr.updatedAt)}</span></div>
            )) : <p className="text-muted-foreground">Nenhum ADR registrado ainda.</p>}
          </CardContent></Card>
        </div>
        <AttachmentsPanel entityType="project" entityId={project.id} attachments={projectAttachments} uploadAction={uploadAttachmentAction} deleteAction={deleteAttachmentAction} />
      </section>

      <section id="atividade" className="scroll-mt-24 space-y-3">
        <h2 className="text-base font-semibold">Atividade recente</h2>
        <Card><CardContent className="space-y-1.5 py-4 text-sm">
          {activities.length ? activities.map((activity) => (
            <div key={activity.id} className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{activity.action}</span>
              <span className="text-xs text-muted-foreground">{activity.entityType} · {formatDate(activity.createdAt)}</span>
            </div>
          )) : <p className="text-muted-foreground">Nenhuma atividade registrada diretamente neste projeto.</p>}
        </CardContent></Card>
      </section>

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
