import { ensureDefaultCategories, listCategories } from "@/modules/categories/service";
import { listProjects } from "@/modules/projects/service";
import { getSettings } from "@/modules/settings/service";
import { CalendarApp } from "@/components/calendar/calendar-app";

export default async function CalendarPage() {
  await ensureDefaultCategories();
  const [projects, categories, settings] = await Promise.all([listProjects(), listCategories(), getSettings().catch(() => null)]);
  const profileName = settings?.profile?.name ?? "WorkHub";
  const locale = settings?.preferences?.locale ?? "pt-BR";
  return <CalendarApp projects={projects.map((p) => ({ id: p.id, name: p.name }))} categories={categories.map((c) => ({ id: c.id, name: c.name }))} profileName={profileName} locale={locale} excludeCalendarIds={["calendar-personal-life"]} />;
}
