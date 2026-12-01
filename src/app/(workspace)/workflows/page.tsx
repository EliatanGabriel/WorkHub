import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { Input } from "@/components/ui/input";
import { listProjects } from "@/modules/projects/service";
import { listAllWorkflowStages, getWorkflowUsage } from "@/modules/workflows/service";
import { createWorkflowStageAction, deleteWorkflowStageAction, updateWorkflowStageAction } from "@/modules/workflows/actions";

export default async function WorkflowsPage() {
  const [stages, projects] = await Promise.all([listAllWorkflowStages(), listProjects()]);
  const projectIds = Array.from(new Set([...stages.map((s) => s.stage.projectId).filter(Boolean), ...projects.map((p) => p.id)] as string[]));
  const usageByProject = new Map<string, Awaited<ReturnType<typeof getWorkflowUsage>>>();
  await Promise.all(projectIds.map(async (id) => { usageByProject.set(id, await getWorkflowUsage(id)); }));
  return (
    <div className="space-y-6">
      <TutorialHint
        id="workflows"
        title="Como usar Workflows"
        steps={[
          { title: "Criar etapa", description: "Defina etapas personalizadas por projeto para demandas e tarefas." },
          { title: "Ordenar", description: "Arraste etapas para reordenar o fluxo de trabalho." },
          { title: "Vincular", description: "Associe etapas a projetos específicos ou use etapas globais." },
        ]}
      />
      <div><h1 className="text-2xl font-semibold tracking-tight">Workflows</h1><p className="text-sm text-muted-foreground">Defina etapas personalizadas por projeto para demandas e tarefas.</p></div>

      <Card><CardHeader><CardTitle>Nova etapa</CardTitle></CardHeader><CardContent><form action={createWorkflowStageAction} className="grid gap-2 md:grid-cols-5">
        <select name="projectId" aria-label="Projeto" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="">Global (todos)</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select name="entityType" aria-label="Entidade" className="h-9 rounded-md border bg-background px-3 text-sm"><option value="DEMAND">Demanda</option><option value="TASK">Tarefa</option></select>
        <Input name="name" placeholder="Nome da etapa" required />
        <Input name="color" type="color" defaultValue="#64748b" aria-label="Cor" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFinal" value="true" />Etapa final</label>
        <Button type="submit" className="md:col-span-5">Criar etapa</Button>
      </form></CardContent></Card>

      {projects.map((project) => {
        const rows = stages.filter((s) => s.stage.projectId === project.id);
        const usage = usageByProject.get(project.id) ?? [];
        return <Card key={project.id}><CardHeader><CardTitle className="flex items-center gap-2"><Link href={`/projects/${project.id}`} className="hover:underline">{project.name}</Link><Badge variant="secondary">{rows.length} etapas</Badge></CardTitle></CardHeader>
          <CardContent className="space-y-2">{rows.map(({ stage }) => {
            const update = updateWorkflowStageAction.bind(null, stage.id);
            const del = deleteWorkflowStageAction.bind(null, stage.id);
            return <form key={stage.id} action={update} className="grid gap-2 md:grid-cols-6 items-center rounded-md border p-2">
              <Input name="name" defaultValue={stage.name} aria-label="Nome da etapa" />
              <Input name="color" type="color" defaultValue={stage.color} aria-label="Cor" />
              <select name="entityType" aria-label="Entidade" defaultValue={stage.entityType} className="h-9 rounded-md border bg-background px-3 text-sm"><option value="DEMAND">Demanda</option><option value="TASK">Tarefa</option></select>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isFinal" value="true" defaultChecked={stage.isFinal} />Final</label>
              <div className="flex gap-1"><Button type="submit" size="sm" variant="secondary">Salvar</Button><Button type="submit" formAction={del} size="sm" variant="ghost">Excluir</Button></div>
              <span className="text-xs text-muted-foreground">{usage.find((u) => u.stage.id === stage.id)?.count ?? 0} demandas</span>
            </form>;
          })}
          {rows.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma etapa personalizada. O Kanban usa os status padrão.</p>}
          </CardContent></Card>;
      })}
      {stages.filter((s) => !s.stage.projectId).length > 0 && <Card><CardHeader><CardTitle>Etapas globais</CardTitle></CardHeader><CardContent className="space-y-2">{stages.filter((s) => !s.stage.projectId).map(({ stage }) => {
        const del = deleteWorkflowStageAction.bind(null, stage.id);
        return <form key={stage.id} action={updateWorkflowStageAction.bind(null, stage.id)} className="flex flex-wrap gap-2 items-center"><Input name="name" defaultValue={stage.name} className="w-48" /><Input name="color" type="color" defaultValue={stage.color} /><Button type="submit" size="sm" variant="secondary">Salvar</Button><Button type="submit" formAction={del} size="sm" variant="ghost">Excluir</Button></form>;
      })}</CardContent></Card>}
    </div>
  );
}
