import { z } from "zod";
import { attachmentEntityValues } from "@/lib/db/schema/attachments";

export const attachmentEntitySchema = z.enum(attachmentEntityValues);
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
  "application/zip",
  "application/x-zip-compressed",
  // Video evidence for bugs
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-msvideo",
  "video/mpeg",
  "video/x-ms-wmv",
  "video/x-matroska",
  "video/ogg",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/yaml",
  "application/x-yaml",
  "text/yaml",
  "text/x-yaml",
]);

export const attachmentFileSchema = z.object({
  name: z.string().min(1),
  size: z.number().int().positive().max(MAX_ATTACHMENT_SIZE, "Arquivo excede 10MB"),
  type: z.string().refine((t) => ALLOWED_ATTACHMENT_TYPES.has(t), "Tipo de arquivo não permitido"),
});

export function validateAttachmentFile(file: Pick<File, "name" | "size" | "type">) {
  return attachmentFileSchema.parse({ name: file.name, size: file.size, type: file.type });
}
