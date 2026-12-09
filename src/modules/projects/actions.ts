"use server";
import { assertAccess } from "@/lib/security/access";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { milestoneFormSchema, projectFormSchema, projectLinkFormSchema } from "@/lib/validations/project";
import { logActivity } from "@/lib/activity";
import { archiveProject, createMilestone, createProject, createProjectLink, deleteMilestone, deleteProject, deleteProjectLink, updateMilestone, updateProject } from "./service";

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

function formToMilestoneInput(formData: FormData) {
  return milestoneFormSchema.safeParse({
    projectId: String(formData.get("projectId") ?? ""),
    name: String(formData.get("name") ?? ""),
    goal: String(formData.get("goal") ?? ""),
    kind: String(formData.get("kind") ?? "MILESTONE"),
    status: String(formData.get("status") ?? "PLANEJADA"),
    startDate: String(formData.get("startDate") ?? ""),
    endDate: String(formData.get("endDate") ?? ""),
  });
}

function revalidateMilestonePaths(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath("/demands");
  revalidatePath("/tasks");
}

export async function createMilestoneAction(formData: FormData) {
  await assertAccess();
  const parsed = formToMilestoneInput(formData);
  if (!parsed.success) redirectWithError("/projects", parsed.error.issues[0]?.message ?? "Dados inválidos");
  const data = parsed.data;
  await createMilestone(data);
  await logActivity({ action: "created", entityType: "milestone", entityId: data.projectId, metadata: { name: data.name, kind: data.kind } });
  revalidateMilestonePaths(data.projectId);
  redirect(`/projects/${data.projectId}`);
}

export async function updateMilestoneAction(id: string, formData: FormData) {
  await assertAccess();
  const parsed = formToMilestoneInput(formData);
  if (!parsed.success) redirectWithError("/projects", parsed.error.issues[0]?.message ?? "Dados inválidos");
  const data = parsed.data;
  await updateMilestone(id, data);
  await logActivity({ action: "updated", entityType: "milestone", entityId: id, metadata: { name: data.name, status: data.status } });
  revalidateMilestonePaths(data.projectId);
}

export async function deleteMilestoneAction(id: string, projectId: string) {
  await assertAccess();
  await deleteMilestone(id);
  await logActivity({ action: "deleted", entityType: "milestone", entityId: id });
  revalidateMilestonePaths(projectId);
}

export async function createProjectLinkAction(formData: FormData) {
  await assertAccess();
  const parsed = projectLinkFormSchema.safeParse({
    projectId: String(formData.get("projectId") ?? ""),
    type: String(formData.get("type") ?? "OTHER"),
    label: String(formData.get("label") ?? ""),
    url: String(formData.get("url") ?? ""),
  });
  if (!parsed.success) redirectWithError(`/projects/${String(formData.get("projectId") ?? "")}`, parsed.error.issues[0]?.message ?? "Link inválido");
  const data = parsed.data;
  await createProjectLink(data);
  await logActivity({ action: "created", entityType: "project_link", entityId: data.projectId, metadata: { label: data.label, type: data.type } });
  revalidatePath(`/projects/${data.projectId}`);
}

export async function deleteProjectLinkAction(id: string, projectId: string) {
  await assertAccess();
  await deleteProjectLink(id);
  await logActivity({ action: "deleted", entityType: "project_link", entityId: id });
  revalidatePath(`/projects/${projectId}`);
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
  revalidatePath("/projects"); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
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
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
  redirect(`/projects/${id}`);
}

export async function archiveProjectAction(id: string) {
  await assertAccess();
  await archiveProject(id);
  await logActivity({ action: "archived", entityType: "project", entityId: id });
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
}


export async function deleteProjectAction(id: string) {
  await assertAccess();
  await deleteProject(id);
  await logActivity({ action: "deleted", entityType: "project", entityId: id });
  revalidatePath("/projects"); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
  redirect("/projects");
}

export async function deleteProjectInlineAction(id: string) {
  await assertAccess();
  await deleteProject(id);
  await logActivity({ action: "deleted", entityType: "project", entityId: id });
  revalidatePath("/projects"); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
}

export async function createProjectInlineAction(formData: FormData) {
  await assertAccess();
  const parsed = formToProjectInput(formData);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
  try {
    const id = await createProject(parsed.data);
    await logActivity({ action: "created", entityType: "project", entityId: id, metadata: { name: parsed.data.name } });
  } catch (e) {
    throw new Error(saveErrorMessage(e));
  }
  revalidatePath("/projects"); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
}

export async function updateProjectInlineAction(id: string, formData: FormData) {
  await assertAccess();
  const parsed = formToProjectInput(formData);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Dados inválidos");
  try {
    await updateProject(id, parsed.data);
    await logActivity({ action: "updated", entityType: "project", entityId: id, metadata: { name: parsed.data.name } });
  } catch (e) {
    throw new Error(saveErrorMessage(e));
  }
  revalidatePath("/projects"); revalidatePath(`/projects/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports"); revalidatePath("/reports/analytics");
}
