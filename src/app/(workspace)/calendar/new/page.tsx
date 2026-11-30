import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventForm } from "@/components/calendar/event-form";
import { createCalendarEventAction } from "@/modules/calendar/actions";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";

export default async function NewEventPage() {
  await ensureDefaultCategories();
  const [projects, categories] = await Promise.all([listProjects(), listCategories()]);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div><h1 className="text-2xl font-semibold tracking-tight">Novo evento</h1><p className="text-sm text-muted-foreground">Adicione um compromisso à sua agenda.</p></div>
      <Card>
        <CardHeader><CardTitle>Dados do evento</CardTitle><CardDescription>Eventos e tarefas com prazo compartilham a mesma agenda.</CardDescription></CardHeader>
        <CardContent><EventForm action={createCalendarEventAction} projects={projects.map(p=>({id:p.id,name:p.name}))} categories={categories.map(c=>({id:c.id,name:c.name}))} submitLabel="Criar evento" /></CardContent>
      </Card>
    </div>
  );
}
