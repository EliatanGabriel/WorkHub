"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { goalFormSchema, goalProgressSchema } from "@/lib/validations/workhub2";
import { createGoal, deleteGoal, updateGoal, updateGoalProgress } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }
function refresh() { revalidatePath("/goals"); revalidatePath("/dashboard"); }

function parse(fd: FormData) {
  return goalFormSchema.parse({
    title: field(fd, "title"),
    description: field(fd, "description"),
    type: field(fd, "type") || "PAGES",
    scope: field(fd, "scope") || "PERSONAL",
    projectId: field(fd, "projectId"),
    category: field(fd, "category"),
    unit: field(fd, "unit"),
    targetValue: field(fd, "targetValue") || "100",
    currentValue: field(fd, "currentValue") || "0",
    startDate: field(fd, "startDate"),
    dueDate: field(fd, "dueDate"),
  });
}

export async function createGoalAction(fd: FormData) {
  await assertAccess();
  const id = await createGoal(parse(fd));
  await logActivity({ action: "created", entityType: "goal", entityId: id });
  refresh();
}

export async function updateGoalAction(id: string, fd: FormData) {
  await assertAccess();
  await updateGoal(id, parse(fd));
  await logActivity({ action: "updated", entityType: "goal", entityId: id });
  refresh();
}

export async function deleteGoalAction(id: string) {
  await assertAccess();
  await deleteGoal(id);
  await logActivity({ action: "deleted", entityType: "goal", entityId: id });
  refresh();
}

export async function updateGoalProgressAction(fd: FormData) {
  await assertAccess();
  const data = goalProgressSchema.parse({
    goalId: field(fd, "goalId"),
    value: field(fd, "value"),
    note: field(fd, "note"),
  });
  await updateGoalProgress(data);
  await logActivity({ action: "progress", entityType: "goal", entityId: data.goalId, metadata: { value: data.value } });
  refresh();
}
