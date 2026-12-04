"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { projectIdeaFormSchema } from "@/lib/validations/organization";
import { archiveIdea, createIdea, deleteIdea, setIdeaStatus, toggleIdeaFavorite, unarchiveIdea, updateIdea } from "./service";

function s(fd: FormData, k: string) {
  return String(fd.get(k) ?? "");
}

function parse(fd: FormData) {
  return projectIdeaFormSchema.parse({
    title: s(fd, "title"),
    content: s(fd, "content"),
    projectId: s(fd, "projectId"),
    status: s(fd, "status"),
    priority: s(fd, "priority"),
    tags: s(fd, "tags"),
    isFavorite: s(fd, "isFavorite") === "on",
  });
}

function rev(id?: string) {
  revalidatePath("/ideas");
  revalidatePath("/projects");
  revalidatePath("/dashboard");
  if (id) revalidatePath(`/ideas/${id}`);
}

export async function createIdeaAction(fd: FormData) {
  await assertAccess();
  const data = parse(fd);
  const id = await createIdea(data);
  await logActivity({ action: "created", entityType: "project_idea", entityId: id, metadata: { title: data.title } });
  rev(id);
  redirect(`/ideas/${id}`);
}

export async function updateIdeaAction(id: string, fd: FormData) {
  await assertAccess();
  const data = parse(fd);
  await updateIdea(id, data);
  await logActivity({ action: "updated", entityType: "project_idea", entityId: id, metadata: { title: data.title } });
  rev(id);
  redirect(`/ideas/${id}`);
}

export async function toggleIdeaFavoriteAction(id: string, value: boolean) {
  await assertAccess();
  await toggleIdeaFavorite(id, value);
  rev(id);
}

export async function setIdeaStatusAction(id: string, status: "NOVA" | "EM_ANALISE" | "APROVADA" | "DESCARTADA") {
  await assertAccess();
  await setIdeaStatus(id, status);
  await logActivity({ action: "updated", entityType: "project_idea", entityId: id, metadata: { status } });
  rev(id);
}

export async function archiveIdeaAction(id: string) {
  await assertAccess();
  await archiveIdea(id);
  rev();
  redirect("/ideas");
}

export async function unarchiveIdeaAction(id: string) {
  await assertAccess();
  await unarchiveIdea(id);
  rev(id);
}

export async function deleteIdeaAction(id: string) {
  await assertAccess();
  await deleteIdea(id);
  rev();
  redirect("/ideas");
}
