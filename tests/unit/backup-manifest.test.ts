import { describe, expect, it } from "vitest";
import { safeValidateBackupManifest, validateBackupManifest } from "@/lib/backup/manifest";

const base = {
  manifestVersion: "1",
  backupId: "b1",
  createdAtUtc: new Date().toISOString(),
  appVersion: "0.1.0",
  gitCommit: null,
  origin: "local",
  backupType: "db",
  scope: "db_only",
  migrationJournalHash: "a".repeat(64),
  migrations: [],
  tableCounts: { projects: 1 },
  database: {
    engine: "sqlite",
    source: "file:./tmp.db",
    backupFile: { path: "database.db", sha256: "b".repeat(64), sizeBytes: 10, kind: "database" },
    integrityCheck: "ok",
    foreignKeysEnabled: true,
  },
  includesAttachmentBlobs: false,
  attachments: { provider: "LocalStorageProvider", inventoryPerformed: true, blobsIncludedInBackup: false, expected: 0, found: 0, copied: 0, notBackedUp: 0, missing: 0, orphanBlobs: 0, items: [], orphanPaths: [] },
  storageOperations: { pendingOrFailed: 0, items: [] },
  files: [{ path: "database.db", sha256: "b".repeat(64), sizeBytes: 10, kind: "database" }],
  consistency: "consistent_best_effort",
  status: "completed",
  warnings: [],
  errors: [],
};

describe("backup manifest", () => {
  it("validates a correct manifest", () => {
    expect(validateBackupManifest(base).backupId).toBe("b1");
  });

  it("rejects invalid sha256", () => {
    const bad = { ...base, files: [{ ...base.files[0], sha256: "oops" }] };
    expect(safeValidateBackupManifest(bad).success).toBe(false);
  });

  it("rejects unknown consistency", () => {
    const bad = { ...base, consistency: "maybe" };
    expect(safeValidateBackupManifest(bad).success).toBe(false);
  });
});
