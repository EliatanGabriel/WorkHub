import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { LocalStorageProvider, getStorageProvider, setStorageProvider } from "@/lib/storage";

const envBackup = { ...process.env };

describe("storage provider selection", () => {
  beforeEach(() => { setStorageProvider(null); process.env = { ...envBackup }; });
  afterEach(() => { setStorageProvider(null); process.env = { ...envBackup }; });

  it("uses local provider in development by default", () => {
    (process.env as Record<string,string>).NODE_ENV = "development";
    delete process.env.STORAGE_PROVIDER;
    const p = getStorageProvider();
    expect(p).toBeInstanceOf(LocalStorageProvider);
  });

  it("fails closed in production when STORAGE_PROVIDER=local", () => {
    (process.env as Record<string,string>).NODE_ENV = "production";
    process.env.STORAGE_PROVIDER = "local";
    expect(() => getStorageProvider()).toThrow(/STORAGE_PROVIDER=local is not allowed in production/);
  });

  it("fails closed in production when STORAGE_PROVIDER is missing (default local)", () => {
    (process.env as Record<string,string>).NODE_ENV = "production";
    delete process.env.STORAGE_PROVIDER;
    expect(() => getStorageProvider()).toThrow(/not allowed in production/);
  });

  it("requires token for vercel-blob provider", () => {
    (process.env as Record<string,string>).NODE_ENV = "production";
    process.env.STORAGE_PROVIDER = "vercel-blob";
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.BLOB_STORE_ID;
    expect(() => getStorageProvider()).toThrow(/BLOB_READ_WRITE_TOKEN/);
  });

  it("local provider blocks traversal and roundtrips in isolated dir", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "wh-storage-"));
    try {
      const p = new LocalStorageProvider(dir);
      const saved = await p.save({ buffer: Buffer.from("abc"), originalName: "a.txt", mimeType: "text/plain", folder: "project/p1" });
      await expect(p.read(saved.storagePath)).resolves.toEqual(Buffer.from("abc"));
      await expect(p.read("../secret")).rejects.toThrow();
      await p.delete(saved.storagePath);
      await expect(p.read(saved.storagePath)).rejects.toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
