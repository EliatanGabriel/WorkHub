import { notFound } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventForm } from "@/components/calendar/event-form";
import { getCalendarEventById } from "@/modules/calendar/service";
import { updateCalendarEventAction, deleteCalendarEventAction } from "@/modules/calendar/actions";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { listCalendarCalendars } from "@/modules/calendar/service";
import { Button } from "@/components/ui/button";
import { ConfirmDeleteForm } from "@/components/shared/confirm-delete";

export default async function EditEventPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams?: Promise<{ originalStartAt?: string; originalEndAt?: string; scope?: string }> }) {
  const { id } = await params; const sp = (await searchParams) ?? {}; await ensureDefaultCategories(); const [data, projects, categories, calendars] = await Promise.all([getCalendarEventById(id, sp.originalStartAt), listProjects(), listCategories(), listCalendarCalendars()]); if (!data) notFound(); const del = deleteCalendarEventAction.bind(null, id, "ALL", null); const projectOpts = projects.map((p) => ({ id: p.id, name: p.name })); const categoryOpts = categories.map((c) => ({ id: c.id, name: c.name }));
  return <div className="mx-auto max-w-3xl space-y-6"><div className="flex items-center justify-between"><h1 className="text-2xl font-semibold tracking-tight">Editar evento</h1><ConfirmDeleteForm action={del} title="Excluir evento?" itemLabel={data.title} description="O evento e suas exceções serão removidos." variant="destructive" size="default" triggerLabel="Excluir" /></div><Card><CardHeader><CardTitle>{data.title}</CardTitle><CardDescription>Eventos e tarefas com prazo compartilham a mesma agenda.</CardDescription></CardHeader><CardContent><EventForm action={updateCalendarEventAction.bind(null, id)} projects={projectOpts} categories={categoryOpts} calendars={calendars} defaultValues={data} submitLabel="Salvar" originalStartAt={sp.originalStartAt ?? data.originalStartAt} originalEndAt={sp.originalEndAt ?? data.originalEndAt} /></CardContent></Card></div>;
}
