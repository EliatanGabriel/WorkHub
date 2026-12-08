import { CalendarApp } from "@/components/calendar/calendar-app";
import { listCalendarCalendars } from "@/modules/calendar/service";
import { listProjects } from "@/modules/projects/service";
import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { getSpacePreferences } from "@/modules/spaces/service";
import { listPersonalTasks } from "@/modules/personal/service";

export default async function PersonalCalendarPage() {
  await ensureDefaultCategories();
  const [projects, categories, preferences, personalTasks] = await Promise.all([listProjects(), listCategories(), getSpacePreferences("personal").catch(() => null), listPersonalTasks()]);
  await listCalendarCalendars();
  return <div className="space-y-4">
    <div><h1 className="text-2xl font-semibold">Calendário pessoal</h1><p className="text-sm text-muted-foreground">Agenda independente com eventos recorrentes, lembretes, dias inteiros e visualizações completas.</p></div>
    <CalendarApp
      projects={projects.map((p) => ({ id: p.id, name: p.name }))}
      categories={categories.map((c) => ({ id: c.id, name: c.name }))}
      profileName={preferences?.displayName ?? "Organização pessoal"}
      locale={preferences?.language ?? "pt-BR"}
      onlyCalendarIds={["calendar-personal-life"]}
      forcedCalendarId="calendar-personal-life"
      tasksApi="/api/calendar/tasks?space=personal"
      relatedTasks={personalTasks.map((task) => ({ id: task.id, name: task.title }))}
    />
  </div>;
}
