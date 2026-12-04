import { FolderKanban } from "lucide-react";
import { TutorialHint } from "@/components/tutorial/tutorial-hint";
import { listProjects } from "@/modules/projects/service";
import { ProjectsClient, type ProjectItem } from "./projects-client";

export default async function ProjectsPage() {
  const rows = await listProjects();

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
  }));

  return (
    <div className="space-y-6">
      <TutorialHint
        id="projects"
        title="Como usar Projetos"
        steps={[
          { title: "Crie um projeto", description: "Clique em 'Novo projeto' e defina nome, categoria, prazo e status." },
          { title: "Adicione links", description: "Salve até três links por projeto para acessar repositório, deploy ou documentação." },
          { title: "Organize", description: "Filtre por status, pesquise por nome e ordene para encontrar rápido." },
        ]}
      />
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
