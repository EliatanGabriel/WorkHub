"use server";
import { assertAccess } from "@/lib/security/access";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { demandFormSchema } from "@/lib/validations/demand";
import { logActivity } from "@/lib/activity";
import { addChecklistItem, createDemand, deleteChecklistItem, toggleChecklistItem, updateDemand, updateDemandStatus } from "./service";

function formToDemandInput(formData: FormData) {
  const raw = Object.fromEntries(formData.entries());
  return demandFormSchema.parse({
    ...raw,
    title: String(raw.title ?? ""),
    type: String(raw.type ?? "TAREFA"),
    priority: String(raw.priority ?? "MEDIA"),
    status: String(raw.status ?? "BACKLOG"),
    assigneeId: String(raw.assigneeId ?? ""),
    milestoneId: String(raw.milestoneId ?? ""),
  });
}

export async function createDemandAction(formData: FormData) {
  await assertAccess();
  const data = formToDemandInput(formData);
  const id = await createDemand(data);
  await logActivity({ action: "created", entityType: "demand", entityId: id, metadata: { title: data.title, type: data.type } });
  revalidatePath("/demands"); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
  redirect(`/demands/${id}`);
}

export async function updateDemandAction(id: string, formData: FormData) {
  await assertAccess();
  const data = formToDemandInput(formData);
  await updateDemand(id, data);
  await logActivity({ action: "updated", entityType: "demand", entityId: id, metadata: { title: data.title } });
  revalidatePath("/demands"); revalidatePath(`/demands/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
  redirect(`/demands/${id}`);
}

export async function moveDemandStatusAction(id: string, status: string) {
  await assertAccess();
  await updateDemandStatus(id, status);
  await logActivity({ action: "status_changed", entityType: "demand", entityId: id, metadata: { status } });
  revalidatePath("/demands"); revalidatePath(`/demands/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
}

export async function addChecklistItemAction(demandId: string, formData: FormData) {
  await assertAccess();
  const title = String(formData.get("title") ?? "").trim();
  if (title) await addChecklistItem(demandId, title);
  revalidatePath(`/demands/${demandId}`);
}

export async function toggleChecklistItemAction(demandId: string, id: string, done: boolean) {
  await assertAccess();
  await toggleChecklistItem(demandId, id, done);
  revalidatePath(`/demands/${demandId}`);
}

export async function deleteChecklistItemAction(demandId: string, id: string) {
  await assertAccess();
  await deleteChecklistItem(demandId, id);
  revalidatePath(`/demands/${demandId}`);
}
