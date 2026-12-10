"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { deleteAttachment, uploadAttachment } from "./service";
import type { AttachmentEntityType } from "@/lib/db/schema";

function revalidateEntity(entityType: AttachmentEntityType, entityId: string) {
  if (entityType === "project") revalidatePath(`/projects/${entityId}`);
  else if (entityType === "demand") { revalidatePath(`/demands/${entityId}`); revalidatePath("/bugs"); revalidatePath(`/bugs/${entityId}`); }
  else if (entityType === "test_result") revalidatePath(`/qa/executions/${entityId}`);
  else if (entityType === "task") revalidatePath(`/tasks/${entityId}`);
  else if (entityType === "qa_plan") revalidatePath(`/qa/plans/${entityId}`);
  else if (entityType === "qa_case") revalidatePath(`/qa/cases/${entityId}`);
  else if (entityType === "activity_report") {
    revalidatePath(`/reports/records/${entityId}`);
    revalidatePath("/reports"); revalidatePath("/reports/analytics");
  }
}

export async function uploadAttachmentAction(entityType: AttachmentEntityType, entityId: string, formData: FormData) {
  await assertAccess();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Arquivo inválido" };
  try {
    await uploadAttachment({ entityType, entityId, file });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Falha no upload" };
  }
  revalidateEntity(entityType, entityId);
  return { ok: true };
}

export async function deleteAttachmentAction(entityType: AttachmentEntityType, entityId: string, attachmentId: string) {
  await assertAccess();
  await deleteAttachment(attachmentId, { entityType, entityId });
  revalidateEntity(entityType, entityId);
}
