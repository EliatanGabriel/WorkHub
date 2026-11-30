"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { releaseChecklistFormSchema, releaseFormSchema } from "@/lib/validations/workhub2";
import { addReleaseChecklistItem, createRelease, deleteRelease, deleteReleaseChecklistItem, toggleReleaseChecklistItem, updateRelease } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }
function refresh() { revalidatePath("/releases"); revalidatePath("/dashboard"); revalidatePath("/reports/qa"); }

function parse(fd: FormData) {
  return releaseFormSchema.parse({
    projectId: field(fd, "projectId"), name: field(fd, "name"), number: field(fd, "number"),
    description: field(fd, "description"), status: field(fd, "status") || "PLANNED",
    targetDate: field(fd, "targetDate"), changelog: field(fd, "changelog"),
  });
}

export async function createReleaseAction(fd: FormData) {
  await assertAccess();
  const id = await createRelease(parse(fd));
  await logActivity({ action: "created", entityType: "release", entityId: id });
  refresh();
}

export async function updateReleaseAction(id: string, fd: FormData) {
  await assertAccess();
  await updateRelease(id, parse(fd));
  await logActivity({ action: "updated", entityType: "release", entityId: id });
  refresh();
}

export async function deleteReleaseAction(id: string) {
  await assertAccess();
  await deleteRelease(id);
  refresh();
}

export async function addReleaseChecklistAction(fd: FormData) {
  await assertAccess();
  const data = releaseChecklistFormSchema.parse({ versionId: field(fd, "versionId"), title: field(fd, "title") });
  await addReleaseChecklistItem(data.versionId, data.title);
  revalidatePath("/releases");
}

export async function toggleReleaseChecklistAction(id: string, done: boolean) {
  await assertAccess();
  await toggleReleaseChecklistItem(id, done);
  revalidatePath("/releases");
}

export async function deleteReleaseChecklistAction(id: string) {
  await assertAccess();
  await deleteReleaseChecklistItem(id);
  revalidatePath("/releases");
}
