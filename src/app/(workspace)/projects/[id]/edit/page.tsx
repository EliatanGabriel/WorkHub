import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectForm } from "@/components/projects/project-form";
import { getProjectById } from "@/modules/projects/service";
import { updateProjectAction } from "@/modules/projects/actions";

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await getProjectById(id);
  if (!project) notFound();
  const action = updateProjectAction.bind(null, project.id);

  return (
    <div className="max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Editar projeto</h1><p className="text-sm text-muted-foreground">{project.name}</p></div>
      <Card><CardHeader><CardTitle>Dados do projeto</CardTitle></CardHeader><CardContent><ProjectForm action={action} initial={project} submitLabel="Salvar alterações" /></CardContent></Card>
    </div>
  );
}
