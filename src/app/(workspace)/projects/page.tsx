import { FolderKanban } from "lucide-react";
import { listProjects } from "@/modules/projects/service";
import { ProjectsClient, type ProjectItem } from "./projects-client";
import { listProjectHealth } from "@/modules/metrics/service";

export default async function ProjectsPage() {
  const [rows, healthList] = await Promise.all([listProjects(), listProjectHealth().catch(() => [])]);
  const healthById = new Map(healthList.map((h) => [h.projectId, h]));

  const projects: ProjectItem[] = rows.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    identifier: p.identifier,
    category: p.category,
    status: p.status as ProjectItem["status"],
    link1: p.link1,
    link2: p.link2,
    link3: p.link3,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    endDate: p.endDate ? p.endDate.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    health: (() => { const h = healthById.get(p.id); return h ? { score: h.score, level: h.level } : undefined; })(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <FolderKanban className="size-6 text-primary" />
          Projetos
        </h1>
        <p className="text-sm text-muted-foreground">Gerencie seus projetos com clareza e acesso rápido aos links.</p>
      </div>

      <ProjectsClient projects={projects} />
    </div>
  );
}
