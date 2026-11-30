import { beforeEach, describe, expect, it, vi } from "vitest";

const insertedOps: unknown[] = [];
const insertedAttachments: unknown[] = [];
const updates: unknown[] = [];
const deletes: unknown[] = [];

const dbMock = {
  select: vi.fn(() => ({
    from: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(async () => [{ id: "entity-1" }]),
        orderBy: vi.fn(async () => []),
      })),
    })),
  })),
  insert: vi.fn(() => ({
    values: vi.fn(async (v: unknown) => {
      if (v && typeof v === "object" && "operationType" in (v as Record<string, unknown>)) insertedOps.push(v);
      else insertedAttachments.push(v);
    }),
  })),
  update: vi.fn(() => ({
    set: vi.fn((v: unknown) => ({
      where: vi.fn(async (w: unknown) => { updates.push({ v, w }); }),
    })),
  })),
  delete: vi.fn(() => ({ where: vi.fn(async (w: unknown) => { deletes.push(w); }) })),
  transaction: vi.fn(async (fn: (tx: typeof dbMock) => Promise<unknown>) => fn(dbMock)),
};

let storage = {
  save: vi.fn(async (input: { storagePath?: string; originalName: string }) => ({ storagePath: input.storagePath ?? "project/p1/generated.txt", fileName: "generated.txt" })),
  read: vi.fn(async () => Buffer.from("x")),
  delete: vi.fn(async () => undefined),
  resolveUrl: vi.fn((p: string) => `/api/files/${p}`),
};

vi.mock("@/lib/db/client", () => ({ db: dbMock }));
vi.mock("@/lib/storage", () => ({ getStorageProvider: () => storage }));
vi.mock("@/lib/db/schema", async (orig) => {
  const actual = await orig<typeof import("@/lib/db/schema")>();
  return { ...actual };
});

function file() { return new File([Buffer.from("abc")], "a.txt", { type: "text/plain" }); }

describe("attachment service compensation/idempotency", () => {
  beforeEach(() => {
    insertedOps.length = 0; insertedAttachments.length = 0; updates.length = 0; deletes.length = 0;
    storage = {
      save: vi.fn(async (input: { storagePath?: string; originalName: string }) => ({ storagePath: input.storagePath ?? "project/p1/generated.txt", fileName: input.storagePath?.split("/").pop() ?? "generated.txt" })),
      read: vi.fn(async () => Buffer.from("x")),
      delete: vi.fn(async () => undefined),
      resolveUrl: vi.fn((p: string) => `/api/files/${p}`),
    };
    dbMock.select.mockImplementation(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn(async () => [{ id: "entity-1" }]), orderBy: vi.fn(async () => []) })) })) }));
    dbMock.insert.mockImplementation(() => ({ values: vi.fn(async (v: unknown) => {
      if (v && typeof v === "object" && "operationType" in (v as Record<string, unknown>)) insertedOps.push(v);
      else insertedAttachments.push(v);
    }) }));
    dbMock.update.mockImplementation(() => ({ set: vi.fn((v: unknown) => ({ where: vi.fn(async (w: unknown) => { updates.push({ v, w }); }) })) }));
    dbMock.delete.mockImplementation(() => ({ where: vi.fn(async (w: unknown) => { deletes.push(w); }) }));
  });

  it("creates PENDING_UPLOAD before storage save", async () => {
    let opCreatedBeforeSave = false;
    storage.save.mockImplementationOnce(async (input: { storagePath?: string }) => {
      opCreatedBeforeSave = insertedOps.some((o) => (o as { status?: string }).status === "PENDING_UPLOAD");
      return { storagePath: input.storagePath ?? "project/p1/generated.txt", fileName: "generated.txt" };
    });
    const { uploadAttachment } = await import("@/modules/attachments/service");
    const res = await uploadAttachment({ entityType: "project", entityId: "p1", file: file() });
    expect(opCreatedBeforeSave).toBe(true);
    expect(insertedOps[0]).toMatchObject({ operationType: "UPLOAD", status: "PENDING_UPLOAD", storagePath: res.storagePath });
  });

  it("fails upload when operation record cannot be created and does not touch storage", async () => {
    dbMock.insert.mockImplementationOnce(() => ({ values: vi.fn(async () => { throw new Error("op insert fail"); }) }));
    const { uploadAttachment } = await import("@/modules/attachments/service");
    await expect(uploadAttachment({ entityType: "project", entityId: "p1", file: file() })).rejects.toThrow("op insert fail");
    expect(storage.save).not.toHaveBeenCalled();
  });

  it("compensates storage when db insert fails and records operation", async () => {
    dbMock.insert.mockImplementation(() => ({ values: vi.fn(async (v: unknown) => {
      if (v && typeof v === "object" && "operationType" in (v as Record<string, unknown>)) { insertedOps.push(v); return; }
      insertedAttachments.push(v);
      throw new Error("db fail");
    }) }));
    const { uploadAttachment } = await import("@/modules/attachments/service");
    await expect(uploadAttachment({ entityType: "project", entityId: "p1", file: file() })).rejects.toThrow("db fail");
    const op = insertedOps[0] as { storagePath: string };
    expect(storage.delete).toHaveBeenCalledWith(op.storagePath);
    expect(updates.some((u) => (u as {v: {status?: string; details?: { compensation?: string }}}).v.status === "FAILED" && (u as {v:{details?:{compensation?:string}}}).v.details?.compensation === "completed")).toBe(true);
  });

  it("surfaces compensation failure and records FAILED operation with storagePath", async () => {
    dbMock.insert.mockImplementation(() => ({ values: vi.fn(async (v: unknown) => {
      if (v && typeof v === "object" && "operationType" in (v as Record<string, unknown>)) { insertedOps.push(v); return; }
      throw new Error("db fail");
    }) }));
    storage.delete.mockRejectedValueOnce(new Error("blob down"));
    const { uploadAttachment } = await import("@/modules/attachments/service");
    await expect(uploadAttachment({ entityType: "project", entityId: "p1", file: file() })).rejects.toThrow(/compensação de storage também falhou/);
    const failed = updates.find((u) => (u as {v: {status?: string}}).v.status === "FAILED") as {v: {errorMessage?: string; details?: {compensation?: string}}} | undefined;
    expect(failed?.v.errorMessage).toContain("compensação falhou");
    expect(failed?.v.details?.compensation).toBe("failed");
    expect((insertedOps[0] as { storagePath?: string }).storagePath).toBeTruthy();
  });

  it("marks storage save failure as FAILED and preserves storagePath", async () => {
    storage.save.mockRejectedValueOnce(new Error("storage down"));
    const { uploadAttachment } = await import("@/modules/attachments/service");
    await expect(uploadAttachment({ entityType: "project", entityId: "p1", file: file() })).rejects.toThrow("storage down");
    const failed = updates.find((u) => (u as {v:{status?:string}}).v.status === "FAILED") as {v:{details?:{phase?:string}}} | undefined;
    expect(failed?.v.details?.phase).toBe("storage_save");
    expect((insertedOps[0] as {storagePath?:string}).storagePath).toBeTruthy();
  });

  it("delete is idempotent when metadata missing", async () => {
    dbMock.select.mockImplementationOnce(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn(async () => []), orderBy: vi.fn(async () => []) })) })) }) as unknown as ReturnType<typeof dbMock.select>);
    const { deleteAttachment } = await import("@/modules/attachments/service");
    await expect(deleteAttachment("missing")).resolves.toEqual({ deleted: false, reason: "not_found" });
    expect(deletes).toHaveLength(0);
  });

  it("delete keeps metadata on storage failure and records FAILED with storagePath", async () => {
    dbMock.select.mockImplementationOnce(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn(async () => [{ id: "a1", entityType: "project", entityId: "p1", storagePath: "project/p1/file.txt", originalName: "a.txt" }]), orderBy: vi.fn(async () => []) })) })) }) as unknown as ReturnType<typeof dbMock.select>);
    storage.delete.mockRejectedValueOnce(new Error("storage fail"));
    const { deleteAttachment } = await import("@/modules/attachments/service");
    await expect(deleteAttachment("a1")).rejects.toThrow(/metadados mantidos/);
    expect(deletes).toHaveLength(0);
    expect(insertedOps[0]).toMatchObject({ operationType: "DELETE", status: "PENDING_DELETE", storagePath: "project/p1/file.txt" });
    expect(updates.some((u) => (u as {v: {status?: string}}).v.status === "FAILED")).toBe(true);
  });

  it("delete rejects an attachment from another parent", async () => {
    dbMock.select.mockImplementationOnce(() => ({ from: vi.fn(() => ({ where: vi.fn(() => ({ limit: vi.fn(async () => [{ id: "a1", entityType: "project", entityId: "p1", storagePath: "project/p1/file.txt", originalName: "a.txt" }]), orderBy: vi.fn(async () => []) })) })) }) as unknown as ReturnType<typeof dbMock.select>);
    const { deleteAttachment } = await import("@/modules/attachments/service");
    await expect(deleteAttachment("a1", { entityType: "project", entityId: "other" })).resolves.toEqual({ deleted: false, reason: "not_found" });
    expect(storage.delete).not.toHaveBeenCalled();
    expect(deletes).toHaveLength(0);
  });
});
