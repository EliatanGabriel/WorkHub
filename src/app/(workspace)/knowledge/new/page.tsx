import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NoteForm } from "@/components/knowledge/note-form";
import { createKnowledgeNoteAction } from "@/modules/knowledge/actions";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";

export default async function NewNotePage() {
  await ensureDefaultCategories();
  const [projects, categories] = await Promise.all([listProjects(), listCategories()]);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Nova nota</h1><p className="text-sm text-muted-foreground">Registre aprendizados, processos e referências.</p></div>
      <Card>
        <CardHeader><CardTitle>Documento</CardTitle><CardDescription>O conteúdo aceita Markdown; use vírgula para separar tags.</CardDescription></CardHeader>
        <CardContent><NoteForm action={createKnowledgeNoteAction} projects={projects.map(p=>({id:p.id,name:p.name}))} categories={categories.map(c=>({id:c.id,name:c.name}))} submitLabel="Criar nota" /></CardContent>
      </Card>
    </div>
  );
}
