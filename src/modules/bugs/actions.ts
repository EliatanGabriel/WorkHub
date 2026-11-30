"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { bugUpdateSchema } from "@/lib/validations/workhub2";
import { updateBug } from "./service";

function field(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }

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
  revalidatePath("/bugs");
  revalidatePath(`/demands/${id}`);
  revalidatePath("/dashboard");
  revalidatePath("/reports/qa");
}
