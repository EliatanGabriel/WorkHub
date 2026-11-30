"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { workflowStageFormSchema } from "@/lib/validations/workhub2";
import { createWorkflowStage, deleteWorkflowStage, reorderWorkflowStages, updateWorkflowStage } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }
function refresh() { revalidatePath("/workflows"); revalidatePath("/demands"); }

function parse(fd: FormData) {
  return workflowStageFormSchema.parse({
    projectId: field(fd, "projectId"), entityType: field(fd, "entityType") || "DEMAND",
    name: field(fd, "name"), color: field(fd, "color") || "#64748b",
    isFinal: field(fd, "isFinal") === "true",
  });
}

export async function createWorkflowStageAction(fd: FormData) {
  await assertAccess();
  const id = await createWorkflowStage(parse(fd));
  await logActivity({ action: "created", entityType: "workflow_stage", entityId: id });
  refresh();
}

export async function updateWorkflowStageAction(id: string, fd: FormData) {
  await assertAccess();
  await updateWorkflowStage(id, parse(fd));
  refresh();
}

export async function deleteWorkflowStageAction(id: string) {
  await assertAccess();
  await deleteWorkflowStage(id);
  refresh();
}

export async function reorderWorkflowStagesAction(ids: string[]) {
  await assertAccess();
  await reorderWorkflowStages(ids);
  refresh();
}
