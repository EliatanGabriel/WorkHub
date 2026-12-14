import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import type { StorageObjectInfo, StorageProvider, StoredFile } from "./types";

const STORAGE_ROOT = path.join(process.cwd(), "data", "uploads");
function sanitizeName(name: string) { return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "file"; }

export class LocalStorageProvider implements StorageProvider {
  constructor(private root = STORAGE_ROOT) {}

  private resolve(storagePath: string) {
    const normalized = path.posix.normalize(storagePath).replace(/^(\.\.(\/|\\\\|$))+/, "").replace(/^\/+/, "");
    const full = path.resolve(this.root, normalized);
    if (!full.startsWith(path.resolve(this.root))) throw new Error("Invalid storage path");
    return { normalized, full };
  }

  async save(input: { buffer: Buffer; originalName: string; mimeType: string; folder: string; storagePath?: string; fileName?: string }): Promise<StoredFile> {
    const safeName = sanitizeName(input.originalName);
    const fileName = input.fileName ?? `${randomUUID()}-${safeName}`;
    const folder = path.posix.normalize(input.folder).replace(/^(\.\.(\/|\\\\|$))+/, "").replace(/^\/+/, "");
    const dir = path.join(this.root, folder);
    await mkdir(dir, { recursive: true });
    const rawPath = input.storagePath ?? path.posix.join(folder, fileName);
    const { normalized, full } = this.resolve(rawPath);
    if (input.storagePath && path.posix.basename(normalized) !== fileName) {
      throw new Error("storagePath fileName mismatch");
    }
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, input.buffer);
    return { storagePath: normalized, fileName };
  }

  async read(storagePath: string): Promise<Buffer> {
    return readFile(this.resolve(storagePath).full);
  }

  async delete(storagePath: string): Promise<void> {
    await rm(this.resolve(storagePath).full, { force: true });
  }

  resolveUrl(storagePath: string): string {
    const { normalized } = this.resolve(storagePath);
    return `/api/files/${normalized.split("/").map(encodeURIComponent).join("/")}`;
  }

  async list(prefix = ""): Promise<string[]> {
    const base = prefix ? this.resolve(prefix).full : path.resolve(this.root);
    const root = path.resolve(this.root);
    const out: string[] = [];
    const walk = async (dir: string): Promise<void> => {
      let entries;
      try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (!full.startsWith(root)) continue;
        if (entry.isDirectory()) await walk(full);
        else if (entry.isFile()) out.push(path.relative(root, full).split(path.sep).join("/"));
      }
    };
    await walk(base);
    return out.sort();
  }

  async exists(storagePath: string): Promise<boolean> {
    try { await stat(this.resolve(storagePath).full); return true; } catch { return false; }
  }

  async stat(storagePath: string): Promise<StorageObjectInfo | null> {
    try {
      const { normalized, full } = this.resolve(storagePath);
      const s = await stat(full);
      if (!s.isFile()) return null;
      return { storagePath: normalized, size: s.size };
    } catch {
      return null;
    }
  }
}
