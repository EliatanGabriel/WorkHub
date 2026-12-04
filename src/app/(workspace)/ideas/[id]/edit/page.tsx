import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { IdeaForm } from "@/components/ideas/idea-form";
import { getIdeaById } from "@/modules/ideas/service";
import { updateIdeaAction } from "@/modules/ideas/actions";
import { listProjects } from "@/modules/projects/service";

export default async function EditIdeaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [data, projects] = await Promise.all([getIdeaById(id), listProjects()]);
  if (!data) notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Editar ideia</h1>
        <p className="text-sm text-muted-foreground">Ajuste os detalhes e o andamento da ideia.</p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>{data.idea.title}</CardTitle>
          <CardDescription>Mantenha o status e a prioridade atualizados.</CardDescription>
        </CardHeader>
        <CardContent>
          <IdeaForm
            action={updateIdeaAction.bind(null, id)}
            projects={projects.map((p) => ({ id: p.id, name: p.name }))}
            defaultValues={data.idea}
            submitLabel="Salvar"
            cancelHref={`/ideas/${id}`}
          />
        </CardContent>
      </Card>
    </div>
  );
}
