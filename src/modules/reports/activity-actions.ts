"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { activityReportCategoryValues, activityReports } from "@/lib/db/schema";
import { assertAccess } from "@/lib/security/access";
import { deleteAttachment, listAttachments, uploadAttachment } from "@/modules/attachments/service";
import { validateAttachmentFile } from "@/lib/validations/attachment";

const activityReportInputSchema = z.object({
  title: z.string().trim().min(1, "Título obrigatório").max(200, "Título muito longo"),
  category: z.enum(activityReportCategoryValues).default("Outros"),
  activityDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
    .refine((value) => !Number.isNaN(new Date(`${value}T12:00:00`).getTime()), "Data inválida"),
  description: z.string().trim().max(50_000, "Descrição muito longa").default(""),
});

function field(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "");
}

function readActivityReportForm(formData: FormData) {
  return activityReportInputSchema.parse({
    title: field(formData, "title"),
    category: field(formData, "category") || "Outros",
    activityDate: field(formData, "activityDate"),
    description: field(formData, "description"),
  });
}

function formFiles(formData: FormData, key: string): File[] {
  return formData.getAll(key).filter((value): value is File => value instanceof File && value.size > 0);
}

function validateFiles(files: File[]) {
  for (const file of files) validateAttachmentFile(file);
}

function revalidateActivityReport(id?: string) {
  revalidatePath("/reports");
  revalidatePath("/reports/records");
  if (id) revalidatePath(`/reports/records/${id}`);
}

async function uploadReportAttachments(reportId: string, files: File[]) {
  for (const file of files) {
    await uploadAttachment({ entityType: "activity_report", entityId: reportId, file });
  }
}

export async function createActivityReportAction(formData: FormData) {
  await assertAccess();
  const data = readActivityReportForm(formData);
  const files = formFiles(formData, "attachments");
  validateFiles(files);

  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(activityReports).values({ id, ...data, createdAt: now, updatedAt: now });
  await uploadReportAttachments(id, files);
  revalidateActivityReport(id);
  redirect(`/reports/records/${id}`);
}

export async function updateActivityReportAction(reportId: string, formData: FormData) {
  await assertAccess();
  const data = readActivityReportForm(formData);
  const files = formFiles(formData, "attachments");
  validateFiles(files);

  const [existing] = await db.select({ id: activityReports.id }).from(activityReports).where(eq(activityReports.id, reportId)).limit(1);
  if (!existing) throw new Error("Relatório não encontrado");

  await db.update(activityReports).set({ ...data, updatedAt: new Date() }).where(eq(activityReports.id, reportId));
  await uploadReportAttachments(reportId, files);
  revalidateActivityReport(reportId);
  redirect(`/reports/records/${reportId}`);
}

export async function deleteActivityReportAction(reportId: string) {
  await assertAccess();

  const attachedFiles = await listAttachments("activity_report", reportId);
  for (const attachment of attachedFiles) {
    await deleteAttachment(attachment.id, { entityType: "activity_report", entityId: reportId });
  }

  await db.delete(activityReports).where(eq(activityReports.id, reportId));
  revalidateActivityReport(reportId);
  redirect("/reports/records");
}
