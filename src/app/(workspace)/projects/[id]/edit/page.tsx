import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectForm } from "@/components/projects/project-form";
import { getProjectById } from "@/modules/projects/service";
import { updateProjectAction } from "@/modules/projects/actions";

export default async function EditProjectPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const [{ id }, { error }] = await Promise.all([params, searchParams]);
  const project = await getProjectById(id);
  if (!project) notFound();
  const action = updateProjectAction.bind(null, project.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Editar projeto</h1><p className="text-sm text-muted-foreground">{project.name}</p></div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Card><CardHeader><CardTitle>Dados do projeto</CardTitle><CardDescription>O identificador é único e aparece em demandas, tarefas e relatórios.</CardDescription></CardHeader><CardContent><ProjectForm action={action} initial={project} submitLabel="Salvar alterações" /></CardContent></Card>
    </div>
  );
}
