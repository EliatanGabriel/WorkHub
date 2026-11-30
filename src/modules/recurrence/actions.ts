"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { recurrenceFormSchema } from "@/lib/validations/workhub2";
import { deleteRecurrence, generateDueOccurrences, saveRecurrence } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }

export async function saveRecurrenceAction(fd: FormData) {
  await assertAccess();
  const data = recurrenceFormSchema.parse({
    taskId: field(fd, "taskId"),
    frequency: field(fd, "frequency") || "DAILY",
    intervalCount: field(fd, "intervalCount") || "1",
    weekdays: field(fd, "weekdays"),
    monthDay: field(fd, "monthDay"),
    customDays: field(fd, "customDays"),
    startDate: field(fd, "startDate"),
    endDate: field(fd, "endDate"),
    active: field(fd, "active") !== "false",
  });
  const id = await saveRecurrence(data);
  await logActivity({ action: "configured", entityType: "task_recurrence", entityId: id, metadata: { taskId: data.taskId, frequency: data.frequency } });
  revalidatePath(`/tasks/${data.taskId}`);
  revalidatePath("/tasks");
}

export async function deleteRecurrenceAction(taskId: string) {
  await assertAccess();
  await deleteRecurrence(taskId);
  revalidatePath(`/tasks/${taskId}`);
}

export async function generateOccurrencesAction() {
  await assertAccess();
  const count = await generateDueOccurrences();
  await logActivity({ action: "generated", entityType: "task_occurrences", entityId: "batch", metadata: { count } });
  revalidatePath("/tasks");
}
