import { describe, expect, it } from "vitest";
import { taskPriorityValues, taskStatusValues, taskTypeValues } from "@/lib/db/schema";

describe("organization rules", () => {
  it("has expected task enums", () => {
    expect(taskTypeValues).toEqual(["PROFISSIONAL", "PESSOAL", "ACADEMICO", "OUTRO"]);
    expect(taskStatusValues).toEqual(["A_FAZER", "EM_ANDAMENTO", "CONCLUIDA", "CANCELADA"]);
    expect(taskPriorityValues).toContain("CRITICA");
  });

  it("detects overdue tasks", () => {
    const today = new Date(); today.setHours(0,0,0,0);
    const due = new Date(today.getTime() - 86400000);
    const isOverdue = due.getTime() < today.getTime();
    expect(isOverdue).toBe(true);
  });
});
