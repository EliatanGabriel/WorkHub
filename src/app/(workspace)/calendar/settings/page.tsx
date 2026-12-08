import { CalendarSettingsForm } from "@/components/calendar/calendar-settings-form";
import { getCalendarSettings } from "@/modules/calendar/settings";

export default async function CalendarSettingsPage() { const settings = await getCalendarSettings(); return <div className="mx-auto max-w-4xl space-y-6"><div><h1 className="text-2xl font-semibold tracking-tight">Configurações do calendário</h1><p className="text-sm text-muted-foreground">Preferências salvas no WorkHub para todos os acessos desta conta.</p></div><CalendarSettingsForm initial={settings} /></div>; }
