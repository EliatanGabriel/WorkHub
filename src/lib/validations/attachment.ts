import { z } from "zod";

export const attachmentEntitySchema = z.enum(["project", "demand", "test_result", "task", "note"]);
export type AttachmentEntityInput = z.infer<typeof attachmentEntitySchema>;

export const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
]);

export const attachmentFileSchema = z.object({
  name: z.string().min(1),
  size: z.number().int().positive().max(MAX_ATTACHMENT_SIZE, "Arquivo excede 10MB"),
  type: z.string().refine((t) => ALLOWED_ATTACHMENT_TYPES.has(t), "Tipo de arquivo não permitido"),
});

export function validateAttachmentFile(file: Pick<File, "name" | "size" | "type">) {
  return attachmentFileSchema.parse({ name: file.name, size: file.size, type: file.type });
}
