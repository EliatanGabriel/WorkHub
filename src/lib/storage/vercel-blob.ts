import { del, put } from "@vercel/blob";
import path from "node:path";
import type { StorageProvider, StoredFile } from "./types";
import { randomUUID } from "node:crypto";

function sanitizeName(name: string) { return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file"; }

export class VercelBlobStorageProvider implements StorageProvider {
  async save(input: { buffer: Buffer; originalName: string; mimeType: string; folder: string; storagePath?: string; fileName?: string }): Promise<StoredFile> {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("BLOB_READ_WRITE_TOKEN não configurado");
    const safeName = sanitizeName(input.originalName);
    const fileName = input.fileName ?? `${randomUUID()}-${safeName}`;
    const storagePath = (input.storagePath ?? `${input.folder}/${fileName}`).replace(/^\/+/, "");
    if (path.posix.basename(storagePath) !== fileName) throw new Error("storagePath fileName mismatch");
    await put(storagePath, input.buffer, { access: "public", token, contentType: input.mimeType, addRandomSuffix: false });
    return { storagePath, fileName };
  }

  async read(storagePath: string): Promise<Buffer> {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("BLOB_READ_WRITE_TOKEN não configurado");
    const { list } = await import("@vercel/blob");
    const found = await list({ prefix: storagePath, token, limit: 1 });
    const blob = found.blobs.find((b) => b.pathname === storagePath);
    if (!blob) throw new Error("Blob not found");
    const res = await fetch(blob.url);
    if (!res.ok) throw new Error("Blob read failed");
    return Buffer.from(await res.arrayBuffer());
  }

  async delete(storagePath: string): Promise<void> {
    const token = process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) throw new Error("BLOB_READ_WRITE_TOKEN não configurado");
    const { list } = await import("@vercel/blob");
    const found = await list({ prefix: storagePath, token, limit: 1 });
    const blob = found.blobs.find((b) => b.pathname === storagePath);
    if (!blob) return; // idempotent
    await del(blob.url, { token });
  }

  resolveUrl(storagePath: string): string {
    return `/api/files/${storagePath.split("/").map(encodeURIComponent).join("/")}`;
  }
}
