"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import type { WorkflowStageFormValues } from "@/lib/validations/workhub2";
import { createWorkflowStage, deleteWorkflowStage, reorderWorkflowStages, updateWorkflowStage } from "./service";

export type WorkflowActionResult =
  | { ok: true; id?: string }
  | { ok: false; error: string };

function refresh() {
  revalidatePath("/workflows");
  revalidatePath("/demands");
  revalidatePath("/tasks");
}

function failure(error: unknown): WorkflowActionResult {
  if (error instanceof z.ZodError) {
    return { ok: false, error: error.issues[0]?.message ?? "Dados inválidos." };
  }
  if (error instanceof Error && error.message) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: "Não foi possível concluir a ação." };
}

export async function createWorkflowStageAction(input: WorkflowStageFormValues): Promise<WorkflowActionResult> {
  try {
    await assertAccess();
    const id = await createWorkflowStage(input);
    await logActivity({ action: "created", entityType: "workflow_stage", entityId: id, metadata: { name: input.name } });
    refresh();
    return { ok: true, id };
  } catch (error) {
    return failure(error);
  }
}

export async function updateWorkflowStageAction(id: string, input: WorkflowStageFormValues): Promise<WorkflowActionResult> {
  try {
    await assertAccess();
    await updateWorkflowStage(id, input);
    await logActivity({ action: "updated", entityType: "workflow_stage", entityId: id, metadata: { name: input.name } });
    refresh();
    return { ok: true, id };
  } catch (error) {
    return failure(error);
  }
}

export async function deleteWorkflowStageAction(id: string): Promise<WorkflowActionResult> {
  try {
    await assertAccess();
    await deleteWorkflowStage(id);
    await logActivity({ action: "deleted", entityType: "workflow_stage", entityId: id });
    refresh();
    return { ok: true, id };
  } catch (error) {
    return failure(error);
  }
}

export async function reorderWorkflowStagesAction(ids: string[]): Promise<WorkflowActionResult> {
  try {
    await assertAccess();
    await reorderWorkflowStages(ids);
    refresh();
    return { ok: true };
  } catch (error) {
    return failure(error);
  }
}
