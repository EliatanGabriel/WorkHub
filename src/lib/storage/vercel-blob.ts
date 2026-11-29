
import { del, get, put } from "@vercel/blob";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { StorageProvider, StoredFile } from "./types";

function sanitizeName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file";
}

export class VercelBlobStorageProvider implements StorageProvider {
  async save(input: {
    buffer: Buffer;
    originalName: string;
    mimeType: string;
    folder: string;
    storagePath?: string;
    fileName?: string;
  }): Promise<StoredFile> {
    const safeName = sanitizeName(input.originalName);
    const fileName = input.fileName ?? `${randomUUID()}-${safeName}`;
    const storagePath = (
      input.storagePath ?? `${input.folder}/${fileName}`
    ).replace(/^\/+/, "");

    if (path.posix.basename(storagePath) !== fileName) {
      throw new Error("storagePath fileName mismatch");
    }

    await put(storagePath, input.buffer, {
      access: "private",
      contentType: input.mimeType,
      addRandomSuffix: false,
      allowOverwrite: false,
    });

    return { storagePath, fileName };
  }

  async read(storagePath: string): Promise<Buffer> {
    const result = await get(storagePath, {
      access: "private",
    });

    if (!result || result.statusCode !== 200) {
      throw new Error("Blob not found");
    }

    return Buffer.from(
      await new Response(result.stream).arrayBuffer()
    );
  }

  async delete(storagePath: string): Promise<void> {
    await del(storagePath);
  }

  resolveUrl(storagePath: string): string {
    return `/api/files/${storagePath
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;
  }
}
