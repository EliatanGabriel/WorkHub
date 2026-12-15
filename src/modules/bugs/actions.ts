"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { bugUpdateSchema } from "@/lib/validations/workhub2";
import { addBugComment, createBug, deleteBug, setBugPriority, setBugStatus, updateBug, updateBugFull, type BugCreateInput } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }

function revalidateBug(id?: string, projectId?: string | null) {
  revalidatePath("/bugs");
  if (id) revalidatePath(`/bugs/${id}`);
  revalidatePath("/projects");
  if (projectId) revalidatePath(`/projects/${projectId}`);
  revalidatePath("/dashboard");
  revalidatePath("/work");
  revalidatePath("/qa");
  revalidatePath("/reports");
  revalidatePath("/reports/analytics");
  revalidatePath("/reports/qa");
}

function bugFields(fd: FormData): BugCreateInput {
  return {
    title: field(fd, "title"),
    description: field(fd, "description"),
    projectId: field(fd, "projectId") || null,
    module: field(fd, "module"),
    severity: field(fd, "severity") || "MEDIUM",
    priority: field(fd, "priority") || "MEDIA",
    status: field(fd, "status") || "ABERTO",
    assigneeId: field(fd, "assigneeId") || null,
    stepsToReproduce: field(fd, "stepsToReproduce"),
    expectedResult: field(fd, "expectedResult"),
    actualResult: field(fd, "actualResult"),
    registeredAt: field(fd, "registeredAt") || null,
    resolvedAt: field(fd, "resolvedAt") || null,
    dueDate: field(fd, "dueDate") || null,
  };
}

export async function updateBugAction(id: string, fd: FormData) {
  await assertAccess();
  const data = bugUpdateSchema.parse({
    severity: field(fd, "severity") || "MEDIUM",
    status: field(fd, "status") || "BACKLOG",
    resolutionNotes: field(fd, "resolutionNotes"),
    versionId: field(fd, "versionId"),
  });
  await updateBug(id, data);
  await logActivity({ action: "updated", entityType: "bug", entityId: id, metadata: { status: data.status, severity: data.severity } });
  revalidateBug(id);
}

export async function createBugAction(fd: FormData) {
  await assertAccess();
  const data = bugFields(fd);
  const id = await createBug(data);
  // Evidence attachments (images / videos / other files) reuse shared attachments infra.
  try {
    const files = fd.getAll("evidence").filter((file): file is File => file instanceof File && file.size > 0);
    if (files.length) {
      const { uploadAttachment } = await import("@/modules/attachments/service");
      for (const file of files) { await uploadAttachment({ entityType: "demand", entityId: id, file }).catch(() => undefined); }
    }
  } catch { /* evidence upload is best-effort at creation; attachments panel remains available */ }
  await logActivity({ action: "created", entityType: "bug", entityId: id, metadata: { name: data.title, title: data.title, projectId: data.projectId ?? undefined } });
  revalidateBug(id, data.projectId ?? null);
  return { id };
}

export async function updateBugFullAction(id: string, fd: FormData) {
  await assertAccess();
  const data = bugFields(fd);
  await updateBugFull(id, data);
  await logActivity({ action: "updated", entityType: "bug", entityId: id, metadata: { name: data.title, title: data.title, status: data.status, severity: data.severity } });
  revalidateBug(id, data.projectId ?? null);
}

export async function setBugStatusAction(id: string, status: string) {
  await assertAccess();
  await setBugStatus(id, status);
  await logActivity({ action: "status_changed", entityType: "bug", entityId: id, metadata: { status } });
  revalidateBug(id);
}

export async function setBugPriorityAction(id: string, priority: string) {
  await assertAccess();
  await setBugPriority(id, priority);
  await logActivity({ action: "updated", entityType: "bug", entityId: id, metadata: { priority } });
  revalidateBug(id);
}

export async function deleteBugAction(id: string) {
  await assertAccess();
  const removed = await deleteBug(id);
  if (removed) await logActivity({ action: "deleted", entityType: "bug", entityId: id, metadata: {} });
  revalidateBug(id);
}

export async function addBugCommentAction(id: string, formData: FormData) {
  await assertAccess();
  const content = field(formData, "content");
  const authorName = field(formData, "authorName") || "Eliatan";
  await addBugComment(id, content, authorName);
  await logActivity({ action: "commented", entityType: "bug", entityId: id, metadata: { name: content.slice(0, 80) } });
  revalidateBug(id);
}

export async function setBugWorkflowStageAction(id: string, stageId: string | null) {
  await assertAccess();
  const { setDemandWorkflowStage } = await import("@/modules/demands/service");
  await setDemandWorkflowStage(id, stageId || null);
  await logActivity({ action: "status_changed", entityType: "bug", entityId: id, metadata: { workflowStageId: stageId || null } });
  revalidateBug(id);
}
