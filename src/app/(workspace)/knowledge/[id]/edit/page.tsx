import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { NoteForm } from "@/components/knowledge/note-form";
import { getKnowledgeNoteById } from "@/modules/knowledge/service";
import { updateKnowledgeNoteAction } from "@/modules/knowledge/actions";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";

export default async function EditNotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureDefaultCategories();
  const [data, projects, categories] = await Promise.all([getKnowledgeNoteById(id), listProjects(), listCategories()]);
  if (!data) notFound();
  return <div className="mx-auto max-w-4xl space-y-6"><div><h1 className="text-2xl font-semibold tracking-tight">Editar nota</h1></div><Card><CardHeader><CardTitle>{data.note.title}</CardTitle></CardHeader><CardContent><NoteForm action={updateKnowledgeNoteAction.bind(null, id)} projects={projects.map(p=>({id:p.id,name:p.name}))} categories={categories.map(c=>({id:c.id,name:c.name}))} defaultValues={data.note as any} submitLabel="Salvar" /></CardContent></Card></div>; // eslint-disable-line @typescript-eslint/no-explicit-any
}
