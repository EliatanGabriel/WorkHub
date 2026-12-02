"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { dashboardSettingsSchema, dashboardWidgetKeys } from "@/lib/validations/workhub2";
import { getSettingsSection, setRawSettingsSection } from "@/modules/settings/service";

export async function saveDashboardWidgetsAction(fd: FormData) {
  await assertAccess();
  const selected = dashboardWidgetKeys.filter((key) => fd.getAll("widgets").includes(key));
  const data = dashboardSettingsSchema.parse({ widgets: selected.length ? selected : [...dashboardWidgetKeys] });
  await setRawSettingsSection("dashboard", data);
  revalidatePath("/dashboard");
  revalidatePath("/settings");
}

const LEGACY_WIDGET_MAP: Record<string, (typeof dashboardWidgetKeys)[number]> = {
  priorityChart: "charts",
  qaChart: "charts",
  events: "agenda",
};

export async function getDashboardSettings() {
  let stored: unknown = null;
  try {
    stored = await getSettingsSection("dashboard");
  } catch (err) {
    // Database may not be ready; fall back to default widgets
    console.warn("getDashboardSettings: failed to read settings", err);
    return dashboardSettingsSchema.parse({});
  }
  if (stored && typeof stored === "object" && "widgets" in (stored as Record<string, unknown>)) {
    const raw = (stored as { widgets?: unknown }).widgets;
    if (Array.isArray(raw)) {
      const mapped = raw.flatMap((item) => {
        if (typeof item !== "string") return [];
        if ((dashboardWidgetKeys as readonly string[]).includes(item)) return [item as (typeof dashboardWidgetKeys)[number]];
        const legacy = LEGACY_WIDGET_MAP[item];
        return legacy ? [legacy] : [];
      });
      const unique = dashboardWidgetKeys.filter((key) => mapped.includes(key));
      if (unique.length > 0) return { widgets: unique };
    }
  }
  const parsed = dashboardSettingsSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : dashboardSettingsSchema.parse({});
}
