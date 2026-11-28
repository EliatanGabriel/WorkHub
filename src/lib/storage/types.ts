export interface StoredFile { storagePath: string; fileName: string; }
export interface StorageObjectInfo { storagePath: string; size?: number; contentType?: string | null; }
export interface StorageProvider {
  save(input: { buffer: Buffer; originalName: string; mimeType: string; folder: string; storagePath?: string; fileName?: string }): Promise<StoredFile>;
  read(storagePath: string): Promise<Buffer>;
  delete(storagePath: string): Promise<void>;
  resolveUrl(storagePath: string): string;
  /** Optional: list stored object paths. Prefix is provider-relative and optional. */
  list?(prefix?: string): Promise<string[]>;
  /** Optional: check existence without throwing on missing. */
  exists?(storagePath: string): Promise<boolean>;
  /** Optional: return metadata if available. */
  stat?(storagePath: string): Promise<StorageObjectInfo | null>;
}
