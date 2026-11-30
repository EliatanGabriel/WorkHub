import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { LocalStorageProvider } from "@/lib/storage";
import { attachmentEntitySchema, validateAttachmentFile } from "@/lib/validations/attachment";

let dir = "";
beforeEach(async () => { dir = await mkdtemp(path.join(os.tmpdir(), "wh-upload-")); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe("attachment validation/storage", () => {
  it("rejects invalid type and large files", () => {
    expect(() => validateAttachmentFile({ name: "a.exe", size: 10, type: "application/x-msdownload" })).toThrow();
    expect(() => validateAttachmentFile({ name: "a.png", size: 11 * 1024 * 1024, type: "image/png" })).toThrow();
  });

  it.each([
    ["application/zip", "archive.zip"],
    ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "sheet.xlsx"],
    ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", "document.docx"],
    ["application/yaml", "config.yaml"],
    ["application/x-yaml", "config.yaml"],
    ["text/yaml", "config.yaml"],
    ["text/x-yaml", "config.yaml"],
  ])("accepts MIME type %s", (mimeType, fileName) => {
    expect(() => validateAttachmentFile({ name: fileName, size: 1024, type: mimeType })).not.toThrow();
  });

  it.each(["qa_plan", "qa_case", "task", "note"])("accepts attachment entity %s", (entityType) => {
    expect(attachmentEntitySchema.parse(entityType)).toBe(entityType);
  });

  it("rejects unknown attachment entity", () => {
    expect(() => attachmentEntitySchema.parse("bogus")).toThrow();
  });

  it("stores, reads and deletes file", async () => {
    const storage = new LocalStorageProvider(dir);
    const saved = await storage.save({ buffer: Buffer.from("hello"), originalName: "a.txt", mimeType: "text/plain", folder: "project/1" });
    const read = await storage.read(saved.storagePath);
    expect(read.toString()).toBe("hello");
    await storage.delete(saved.storagePath);
    await expect(storage.read(saved.storagePath)).rejects.toBeTruthy();
  });
});
