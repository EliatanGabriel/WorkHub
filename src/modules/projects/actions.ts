"use server";
import { assertAccess } from "@/lib/security/access";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { projectFormSchema } from "@/lib/validations/project";
import { logActivity } from "@/lib/activity";
import { archiveProject, createProject, updateProject } from "./service";

function formToProjectInput(formData: FormData) {
  const raw = Object.fromEntries(formData.entries());
  return projectFormSchema.safeParse({
    ...raw,
    name: String(raw.name ?? ""),
    identifier: String(raw.identifier ?? "").trim().toUpperCase(),
    status: String(raw.status ?? "active"),
  });
}

function redirectWithError(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

function saveErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  if (/UNIQUE|unique constraint/i.test(message)) return "Já existe um projeto com esse identificador.";
  return "Não foi possível salvar o projeto. Tente novamente.";
}

export async function createProjectAction(formData: FormData) {
  await assertAccess();
  const parsed = formToProjectInput(formData);
  if (!parsed.success) redirectWithError("/projects/new", parsed.error.issues[0]?.message ?? "Dados inválidos");
  const data = parsed.data;
  let id: string;
  try {
    id = await createProject(data);
  } catch (error) {
    redirectWithError("/projects/new", saveErrorMessage(error));
  }
  await logActivity({ action: "created", entityType: "project", entityId: id, metadata: { name: data.name } });
  revalidatePath("/projects"); revalidatePath("/dashboard"); revalidatePath("/reports");
  redirect(`/projects/${id}`);
}

export async function updateProjectAction(id: string, formData: FormData) {
  await assertAccess();
  const parsed = formToProjectInput(formData);
  const path = `/projects/${id}/edit`;
  if (!parsed.success) redirectWithError(path, parsed.error.issues[0]?.message ?? "Dados inválidos");
  const data = parsed.data;
  try {
    await updateProject(id, data);
  } catch (error) {
    redirectWithError(path, saveErrorMessage(error));
  }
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
