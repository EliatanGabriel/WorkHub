import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NoteForm } from "@/components/knowledge/note-form";
import { getKnowledgeNoteById } from "@/modules/knowledge/service";
import { updateKnowledgeNoteAction } from "@/modules/knowledge/actions";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";

type NoteDefaults = NonNullable<Parameters<typeof NoteForm>[0]["defaultValues"]>;

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureDefaultCategories();
  const [data, projects, categories] = await Promise.all([getKnowledgeNoteById(id), listProjects(), listCategories()]);
  if (!data) notFound();
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Editar nota</h1><p className="text-sm text-muted-foreground">Ajuste o conteúdo e a organização da nota.</p></div>
      <Card>
        <CardHeader><CardTitle>{data.note.title}</CardTitle><CardDescription>O conteúdo aceita Markdown; use vírgula para separar tags.</CardDescription></CardHeader>
        <CardContent><NoteForm action={updateKnowledgeNoteAction.bind(null, id)} projects={projects.map(p=>({id:p.id,name:p.name}))} categories={categories.map(c=>({id:c.id,name:c.name}))} defaultValues={data.note as unknown as NoteDefaults} submitLabel="Salvar" /></CardContent>
      </Card>
    </div>
  );
}
