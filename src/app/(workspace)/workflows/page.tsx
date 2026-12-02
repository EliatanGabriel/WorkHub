import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { WorkflowsClient } from "@/components/workflows/workflows-client";
import type { WorkflowStageItem, WorkflowStats } from "@/components/workflows/types";
import { listProjects } from "@/modules/projects/service";
import { listAllWorkflowStages } from "@/modules/workflows/service";

export default async function WorkflowsPage() {
  const [stages, projects] = await Promise.all([listAllWorkflowStages(), listProjects()]);

  const items: WorkflowStageItem[] = stages.map(({ stage, project }) => ({
    id: stage.id,
    projectId: stage.projectId,
    projectName: project?.name ?? null,
    entityType: stage.entityType,
    name: stage.name,
    color: stage.color,
    position: stage.position,
    isFinal: stage.isFinal,
    createdAt: stage.createdAt.toISOString(),
  }));

  const stats: WorkflowStats = {
    total: items.length,
    global: items.filter((stage) => stage.projectId === null).length,
    project: items.filter((stage) => stage.projectId !== null).length,
    flows: new Set(items.map((stage) => `${stage.projectId ?? "global"}:${stage.entityType}`)).size,
    demands: items.filter((stage) => stage.entityType === "DEMAND").length,
    tasks: items.filter((stage) => stage.entityType === "TASK").length,
  };

  return (
    <div className="space-y-6">
      <TutorialHint
        id="workflows"
        title="Como usar Workflows"
        steps={[
          {
            title: "Criar etapa",
            description: "Defina etapas personalizadas por projeto ou globais para demandas e tarefas.",
          },
          {
            title: "Organizar o fluxo",
            description: "Arraste as etapas ou use as setas para definir a ordem do processo.",
          },
          {
            title: "Editar e excluir",
            description: "Ajuste nome, cor e etapa final. A exclusão não altera demandas ou tarefas existentes.",
          },
        ]}
      />

      <WorkflowsClient
        stages={items}
        projects={projects.map((project) => ({ id: project.id, name: project.name }))}
        stats={stats}
      />
    </div>
  );
}
