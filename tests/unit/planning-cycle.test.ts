import { describe, expect, it } from "vitest";
import { hasDependencyPath, wouldCreateCycle, wouldCreateSubtaskCycle } from "@/modules/tasks/service";

const edges = [
  { fromTaskId: "a", toTaskId: "b" },
  { fromTaskId: "b", toTaskId: "c" },
];

describe("planning cycle detection", () => {
  it("finds existing paths between tasks", () => {
    expect(hasDependencyPath(edges, "a", "c")).toBe(true);
    expect(hasDependencyPath(edges, "c", "a")).toBe(false);
  });

  it("rejects self dependencies", () => {
    expect(wouldCreateCycle(edges, "a", "a")).toBe(true);
  });

  it("rejects a dependency that closes a cycle", () => {
    expect(wouldCreateCycle(edges, "c", "a")).toBe(true);
    expect(wouldCreateCycle(edges, "a", "d")).toBe(false);
  });

  it("rejects subtask hierarchies that close a cycle", () => {
    const rows = [{ id: "a", parentTaskId: null as string | null }, { id: "b", parentTaskId: "a" }, { id: "c", parentTaskId: "b" }];
    expect(wouldCreateSubtaskCycle(rows, "b", "a")).toBe(true);
    expect(wouldCreateSubtaskCycle(rows, "a", "a")).toBe(true);
    expect(wouldCreateSubtaskCycle(rows, "a", "c")).toBe(false);
  });
});
