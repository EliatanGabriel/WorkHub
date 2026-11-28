"use server";
import { assertAccess } from "@/lib/security/access";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { projectFormSchema } from "@/lib/validations/project";
import { logActivity } from "@/lib/activity";
import { archiveProject, createProject, updateProject } from "./service";

function formToProjectInput(formData: FormData) {
  const raw = Object.fromEntries(formData.entries());
  return projectFormSchema.parse({
    ...raw,
    name: String(raw.name ?? ""),
    identifier: String(raw.identifier ?? ""),
    status: String(raw.status ?? "active"),
  });
}

export async function createProjectAction(formData: FormData) {
  await assertAccess();
  const data = formToProjectInput(formData);
  const id = await createProject(data);
  await logActivity({ action: "created", entityType: "project", entityId: id, metadata: { name: data.name } });
  revalidatePath("/projects"); revalidatePath("/dashboard"); revalidatePath("/reports");
  redirect(`/projects/${id}`);
}

export async function updateProjectAction(id: string, formData: FormData) {
  await assertAccess();
  const data = formToProjectInput(formData);
  await updateProject(id, data);
  await logActivity({ action: "updated", entityType: "project", entityId: id, metadata: { name: data.name } });
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports");
  redirect(`/projects/${id}`);
}

export async function archiveProjectAction(id: string) {
  await assertAccess();
  await archiveProject(id);
  await logActivity({ action: "archived", entityType: "project", entityId: id });
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports");
}
