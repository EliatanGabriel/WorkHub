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

export async function getDashboardSettings() {
  const stored = await getSettingsSection("dashboard");
  const parsed = dashboardSettingsSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : dashboardSettingsSchema.parse({});
}
