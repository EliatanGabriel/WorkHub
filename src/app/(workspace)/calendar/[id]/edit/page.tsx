import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventForm } from "@/components/calendar/event-form";
import { getCalendarEventById } from "@/modules/calendar/service";
import { updateCalendarEventAction, deleteCalendarEventAction } from "@/modules/calendar/actions";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { Button } from "@/components/ui/button";

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await ensureDefaultCategories();
  const [data, projects, categories] = await Promise.all([getCalendarEventById(id), listProjects(), listCategories()]);
  if (!data) notFound();
  const del = deleteCalendarEventAction.bind(null, id);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold tracking-tight">Editar evento</h1><form action={del}><Button type="submit" variant="destructive">Excluir</Button></form></div>
      <Card>
        <CardHeader><CardTitle>{data.event.title}</CardTitle><CardDescription>Eventos e tarefas com prazo compartilham a mesma agenda.</CardDescription></CardHeader>
        <CardContent><EventForm action={updateCalendarEventAction.bind(null, id)} projects={projects.map(p=>({id:p.id,name:p.name}))} categories={categories.map(c=>({id:c.id,name:c.name}))} defaultValues={data.event} submitLabel="Salvar" /></CardContent>
      </Card>
    </div>
  );
}
