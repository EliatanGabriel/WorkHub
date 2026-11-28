import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { sha256Buffer, sha256File } from "@/lib/backup/checksum";

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

describe("backup checksums", () => {
  it("hashes buffer deterministically", () => {
    expect(sha256Buffer("abc")).toBe(sha256Buffer("abc"));
    expect(sha256Buffer("abc")).not.toBe(sha256Buffer("abcd"));
  });

  it("hashes file content", async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "wh-ck-"));
    dirs.push(dir);
    const f = path.join(dir, "a.txt");
    writeFileSync(f, "hello");
    expect(await sha256File(f)).toBe(sha256Buffer("hello"));
  });
});
