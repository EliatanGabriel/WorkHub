"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { inboxFormSchema } from "@/lib/validations/workhub2";
import { convertInboxItem, createInboxItem, setInboxStatus, type ConversionTarget } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }

function refresh() {
  revalidatePath("/inbox");
  revalidatePath("/dashboard");
  revalidatePath("/tasks");
  revalidatePath("/demands");
  revalidatePath("/knowledge");
}

export async function createInboxItemAction(fd: FormData) {
  await assertAccess();
  const data = inboxFormSchema.parse({
    kind: field(fd, "kind") || "NOTE",
    title: field(fd, "title"),
    content: field(fd, "content"),
    projectId: field(fd, "projectId"),
    dueDate: field(fd, "dueDate"),
  });
  const id = await createInboxItem(data);
  await logActivity({ action: "created", entityType: "inbox_item", entityId: id, metadata: { title: data.title } });
  refresh();
}

export async function setInboxStatusAction(id: string, status: "NEW" | "PROCESSED" | "DISCARDED") {
  await assertAccess();
  await setInboxStatus(id, status);
  refresh();
}

export async function convertInboxItemAction(id: string, target: ConversionTarget) {
  await assertAccess();
  const result = await convertInboxItem(id, target);
  await logActivity({ action: "converted", entityType: "inbox_item", entityId: id, metadata: result });
  refresh();
}
