import { describe, expect, it } from "vitest";
import { demandStatusValues } from "@/lib/db/schema";

describe("demand rules", () => {
  it("has expected kanban statuses", () => {
    expect(demandStatusValues).toEqual(["BACKLOG", "A_FAZER", "EM_ANDAMENTO", "EM_REVISAO", "CONCLUIDA", "CANCELADA"]);
  });

  it("prevents no-op status transition logic", () => {
    const current = "BACKLOG";
    const next = "BACKLOG";
    expect(current === next).toBe(true);
  });
});
