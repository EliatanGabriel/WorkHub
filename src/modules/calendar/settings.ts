import { z } from "zod";
import { safeTimeZone } from "@/lib/calendar-time";
import { getSettingsSection, setRawSettingsSection } from "@/modules/settings/service";
import type { CalendarSettings, CalendarView } from "./types";

export const DEFAULT_CALENDAR_SETTINGS: CalendarSettings = {
  language: "pt-BR",
  timeZone: "America/Sao_Paulo",
  dateFormat: "DD/MM/YYYY",
  timeFormat: "24",
  weekStartsOn: "sunday",
  defaultEventDuration: 30,
  defaultReminders: [10],
  density: "comfortable",
  defaultView: "month",
  showWeekends: true,
  showTasks: true,
  hourStart: 0,
  hourEnd: 24,
  slotMinutes: 30,
};

const schema = z.object({
  language: z.enum(["pt-BR", "en"]).default("pt-BR"),
  timeZone: z.string().trim().min(1).max(100).default("America/Sao_Paulo"),
  dateFormat: z.enum(["DD/MM/YYYY", "YYYY-MM-DD", "MM/DD/YYYY"]).default("DD/MM/YYYY"),
  timeFormat: z.enum(["24", "12"]).default("24"),
  weekStartsOn: z.enum(["sunday", "monday", "saturday"]).default("sunday"),
  defaultEventDuration: z.coerce.number().int().min(5).max(480).default(30),
  defaultReminders: z.array(z.coerce.number().int().min(0).max(40320)).max(20).default([10]),
  density: z.enum(["comfortable", "compact"]).default("comfortable"),
  defaultView: z.enum(["day", "week", "month", "year", "agenda"]).default("month"),
  showWeekends: z.coerce.boolean().default(true),
  showTasks: z.coerce.boolean().default(true),
  hourStart: z.coerce.number().int().min(0).max(23).default(0),
  hourEnd: z.coerce.number().int().min(1).max(24).default(24),
  slotMinutes: z.coerce.number().int().min(5).max(60).default(30),
});

export async function getCalendarSettings(): Promise<CalendarSettings> {
  const stored = await getSettingsSection("calendar").catch(() => null); const raw = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  const merged = schema.safeParse({ ...DEFAULT_CALENDAR_SETTINGS, ...(raw as Record<string, unknown>) }); if (!merged.success) return DEFAULT_CALENDAR_SETTINGS;
  const value = merged.data; value.timeZone = safeTimeZone(value.timeZone); if (value.hourEnd <= value.hourStart) { value.hourStart = 0; value.hourEnd = 24; } return value;
}

export async function saveCalendarSettings(input: Partial<CalendarSettings>): Promise<CalendarSettings> {
  const current = await getCalendarSettings(); const parsed = schema.parse({ ...current, ...input }); parsed.timeZone = safeTimeZone(parsed.timeZone); if (parsed.hourEnd <= parsed.hourStart) throw new Error("Fim do expediente deve ser depois do início"); await setRawSettingsSection("calendar", parsed); return parsed;
}

export type CalendarSettingsInput = Partial<CalendarSettings>;
export type CalendarViewSetting = CalendarView;
