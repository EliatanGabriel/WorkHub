"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { notificationPreferencesSchema } from "@/lib/validations/workhub2";
import { setRawSettingsSection } from "@/modules/settings/service";
import { deleteNotification, generateDueNotifications, markAllNotificationsRead, markNotificationRead } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }
function refresh() { revalidatePath("/notifications"); revalidatePath("/dashboard"); revalidatePath("/", "layout"); }

export async function markNotificationReadAction(id: string) {
  await assertAccess();
  await markNotificationRead(id);
  refresh();
}

export async function markAllNotificationsReadAction() {
  await assertAccess();
  await markAllNotificationsRead();
  refresh();
}

export async function deleteNotificationAction(id: string) {
  await assertAccess();
  await deleteNotification(id);
  refresh();
}

export async function generateNotificationsAction() {
  await assertAccess();
  await generateDueNotifications();
  refresh();
}

export async function saveNotificationPreferencesAction(fd: FormData) {
  await assertAccess();
  const data = notificationPreferencesSchema.parse({
    deadlines: field(fd, "deadlines") === "true",
    pendingTasks: field(fd, "pendingTasks") === "true",
    projectEvents: field(fd, "projectEvents") === "true",
    daysAhead: field(fd, "daysAhead") || "3",
  });
  await setRawSettingsSection("notifications", data);
  refresh();
}
