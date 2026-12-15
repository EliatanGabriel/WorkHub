"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { demandFormSchema } from "@/lib/validations/demand";
import { deleteDemand, getDemandById, updateDemand } from "./service";

function s(fd: FormData, k: string) {
  return String(fd.get(k) ?? "");
}

function refresh(id?: string) {
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  if (id) revalidatePath(`/demands/${id}`);
}

export async function updateDemandAction(id: string, fd: FormData) {
  await assertAccess();
  const parsed = demandFormSchema.safeParse({
    title: s(fd, "title"),
    description: s(fd, "description"),
    type: s(fd, "type") || "MELHORIA",
    projectId: s(fd, "projectId"),
    assigneeId: s(fd, "assigneeId"),
    milestoneId: s(fd, "milestoneId"),
    priority: s(fd, "priority") || "MEDIA",
    status: s(fd, "status") || "BACKLOG",
    dueDate: s(fd, "dueDate"),
    acceptanceCriteria: s(fd, "acceptanceCriteria"),
    technicalNotes: s(fd, "technicalNotes"),
  });
  if (!parsed.success) {
    redirect(`/demands/${id}?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Dados inválidos")}`);
  }
  const workflowStageId = s(fd, "workflowStageId");
  await updateDemand(id, { ...parsed.data, workflowStageId: workflowStageId || null });
  await logActivity({ action: "updated", entityType: "demand", entityId: id, metadata: { type: parsed.data.type } });
  refresh(id);
  redirect(`/demands/${id}?saved=${encodeURIComponent("Demanda atualizada")}`);
}

export async function deleteDemandAction(id: string) {
  await assertAccess();
  const existing = await getDemandById(id);
  await deleteDemand(id);
  await logActivity({ action: "deleted", entityType: "demand", entityId: id, metadata: { type: existing?.demand.type } });
  refresh(id);
  const projectId = existing?.demand.projectId;
  redirect(projectId ? `/projects/${projectId}` : "/dashboard");
}
