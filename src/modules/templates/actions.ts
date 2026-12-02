"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { templateFormSchema } from "@/lib/validations/workhub2";
import { createTemplate, deleteTemplate, duplicateTemplate, instantiateTemplate, updateTemplate } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }

export async function createTemplateAction(fd: FormData) {
  await assertAccess();
  const data = templateFormSchema.parse({
    kind: field(fd, "kind"), name: field(fd, "name"), description: field(fd, "description"), payload: field(fd, "payload") || "{}",
  });
  const id = await createTemplate(data);
  await logActivity({ action: "created", entityType: "template", entityId: id, metadata: { kind: data.kind } });
  revalidatePath("/templates");
}

export async function updateTemplateAction(id: string, fd: FormData) {
  await assertAccess();
  const data = templateFormSchema.parse({
    kind: field(fd, "kind"), name: field(fd, "name"), description: field(fd, "description"), payload: field(fd, "payload") || "{}",
  });
  await updateTemplate(id, data);
  await logActivity({ action: "updated", entityType: "template", entityId: id, metadata: { kind: data.kind } });
  revalidatePath("/templates");
  revalidatePath(`/templates/${id}`);
}

export async function duplicateTemplateAction(id: string) {
  await assertAccess();
  const newId = await duplicateTemplate(id);
  await logActivity({ action: "duplicated", entityType: "template", entityId: newId });
  revalidatePath("/templates");
}

export async function deleteTemplateAction(id: string) {
  await assertAccess();
  await deleteTemplate(id);
  revalidatePath("/templates");
}

export async function instantiateTemplateAction(id: string, fd: FormData) {
  await assertAccess();
  const result = await instantiateTemplate(id, { title: field(fd, "title"), projectId: field(fd, "projectId") });
  await logActivity({ action: "instantiated", entityType: "template", entityId: id, metadata: result });
  revalidatePath("/templates");
  revalidatePath(`/${result.entityType === "project" ? "projects" : result.entityType === "task" ? "tasks" : "demands"}`);
}
