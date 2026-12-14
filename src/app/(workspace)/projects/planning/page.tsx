import { ClipboardList } from "lucide-react";
import { getPlanningProjects } from "@/modules/project-planning/service";
import { PlanningProjectsClient } from "@/components/project-planning/planning-projects-client";
import type { PlanningProjectItem } from "@/components/project-planning/types";

export default async function ProjectPlanningPage() {
  const rows = await getPlanningProjects();
  const projects: PlanningProjectItem[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    description: row.description ?? null,
    category: row.category ?? null,
    status: row.status,
    createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt : new Date(row.updatedAt),
    progress: Number(row.progress ?? 0),
    technologies: Number(row.technologies ?? 0),
    features: Number(row.features ?? 0),
    stages: Number(row.stages ?? 0),
    documents: Number(row.documents ?? 0),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ClipboardList className="size-6 text-primary" />
          Planejamento de projetos
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Transforme ideias em projetos estruturados, com arquitetura, tecnologias, funcionalidades e documentação.
        </p>
      </div>
      <PlanningProjectsClient projects={projects} />
    </div>
  );
}
