import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { IdeaForm } from "@/components/ideas/idea-form";
import { createIdeaAction } from "@/modules/ideas/actions";
import { listProjects } from "@/modules/projects/service";

export default async function NewIdeaPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const projects = await listProjects();
  const selectedProject = projects.find((p) => p.id === sp.projectId);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Nova ideia</h1>
        <p className="text-sm text-muted-foreground">Registre uma ideia e vincule ao projeto relacionado.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{selectedProject ? selectedProject.name : "Ideia"}</CardTitle>
          <CardDescription>Descreva o contexto e acompanhe o status da ideia.</CardDescription>
        </CardHeader>
        <CardContent>
          <IdeaForm
            action={createIdeaAction}
            projects={projects.map((p) => ({ id: p.id, name: p.name }))}
            defaultValues={{ projectId: selectedProject?.id ?? "" }}
            submitLabel="Criar ideia"
          />
        </CardContent>
      </Card>
    </div>
  );
}
