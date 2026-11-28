import type { StorageProvider } from "./types";
import { LocalStorageProvider } from "./local";
import { VercelBlobStorageProvider } from "./vercel-blob";

export type { StorageProvider, StoredFile } from "./types";
export { LocalStorageProvider } from "./local";
export { VercelBlobStorageProvider } from "./vercel-blob";

let provider: StorageProvider | null = null;

export function getStorageProvider(): StorageProvider {
  if (provider) return provider;
  const kind = process.env.STORAGE_PROVIDER ?? "local";
  if (process.env.NODE_ENV === "production" && kind === "local") {
    throw new Error("STORAGE_PROVIDER=local is not allowed in production. Configure STORAGE_PROVIDER=vercel-blob and BLOB_READ_WRITE_TOKEN.");
  }
  if (kind === "vercel-blob") {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      throw new Error("BLOB_READ_WRITE_TOKEN is required when STORAGE_PROVIDER=vercel-blob");
    }
    provider = new VercelBlobStorageProvider();
  } else {
    provider = new LocalStorageProvider();
  }
  return provider;
}

export function setStorageProvider(next: StorageProvider | null) {
  provider = next;
}
