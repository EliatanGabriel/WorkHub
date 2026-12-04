"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { notificationPreferencesSchema } from "@/lib/validations/workhub2";
import { setRawSettingsSection } from "@/modules/settings/service";
import { deleteNotification, generateDueNotifications, markAllNotificationsRead, markNotificationRead, retryNotificationDelivery } from "./service";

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
  const checked = (key: string) => ["true", "on", "1"].includes(field(fd, key));
  const data = notificationPreferencesSchema.parse({
    deadlines: checked("deadlines"),
    pendingTasks: checked("pendingTasks"),
    projectEvents: checked("projectEvents"),
    daysAhead: field(fd, "daysAhead") || "3",
    emailEnabled: checked("emailEnabled"),
    emailTo: field(fd, "emailTo").trim(),
    webhookEnabled: checked("webhookEnabled"),
    webhookUrl: field(fd, "webhookUrl").trim(),
    pushEnabled: checked("pushEnabled"),
  });
  await setRawSettingsSection("notifications", data);
  refresh();
}

export async function retryNotificationDeliveryAction(id: string) {
  await assertAccess();
  await retryNotificationDelivery(id);
  refresh();
}
