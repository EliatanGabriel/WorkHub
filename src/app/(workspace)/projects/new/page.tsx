import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectForm } from "@/components/projects/project-form";
import { createProjectAction } from "@/modules/projects/actions";

export default function NewProjectPage() {
  return (
    <div className="max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Novo projeto</h1><p className="text-sm text-muted-foreground">Cadastre um projeto real no WorkHub.</p></div>
      <Card><CardHeader><CardTitle>Dados do projeto</CardTitle></CardHeader><CardContent><ProjectForm action={createProjectAction} submitLabel="Criar projeto" /></CardContent></Card>
    </div>
  );
}
