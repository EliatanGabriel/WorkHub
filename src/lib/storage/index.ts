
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
    throw new Error(
      "STORAGE_PROVIDER=local is not allowed in production. Configure STORAGE_PROVIDER=vercel-blob and connect a Vercel Blob store."
    );
  }

  if (kind === "vercel-blob") {
    const hasOidc = !!process.env.BLOB_STORE_ID;
    const hasReadWriteToken = !!process.env.BLOB_READ_WRITE_TOKEN;

    if (!hasOidc && !hasReadWriteToken) {
      throw new Error(
        "Vercel Blob requires BLOB_STORE_ID for OIDC or BLOB_READ_WRITE_TOKEN."
      );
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
