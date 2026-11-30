import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectForm } from "@/components/projects/project-form";
import { createProjectAction } from "@/modules/projects/actions";

export default async function NewProjectPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Novo projeto</h1><p className="text-sm text-muted-foreground">Cadastre um projeto real no WorkHub.</p></div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Card><CardHeader><CardTitle>Dados do projeto</CardTitle><CardDescription>O identificador é único e aparece em demandas, tarefas e relatórios.</CardDescription></CardHeader><CardContent><ProjectForm action={createProjectAction} submitLabel="Criar projeto" /></CardContent></Card>
    </div>
  );
}
