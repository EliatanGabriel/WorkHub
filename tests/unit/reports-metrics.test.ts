import { describe, expect, it } from "vitest";
import {
  BUG_AGING_STALE_DAYS,
  bugAgeDays,
  bugAging,
  caseExecutionCoverage,
  qaApprovalRate,
  retestExecutions,
  retestRate,
} from "@/modules/reports/calculations";

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

describe("report metric helpers", () => {
  it("computes case coverage ignoring executions of unknown cases", () => {
    const cases = [{ id: "c1" }, { id: "c2" }, { id: "c3" }];
    const executions = [{ caseId: "c1" }, { caseId: "c1" }, { caseId: "other" }];
    expect(caseExecutionCoverage(cases, executions)).toEqual({
      totalCases: 3,
      coveredCases: 1,
      uncoveredCases: 2,
      coverageRate: 33,
    });
    expect(caseExecutionCoverage([], executions).coverageRate).toBe(0);
  });

  it("computes bug age and counts only open stale bugs", () => {
    const now = day("2026-01-20");
    const bugs = [
      { createdAt: day("2026-01-01") },
      { createdAt: day("2026-01-18") },
      { createdAt: day("2026-01-01"), completedAt: day("2026-01-19") },
    ];
    expect(bugAgeDays(bugs[0], now)).toBe(19);
    expect(bugAgeDays(bugs[2], now)).toBe(18);
    expect(bugAging(bugs, now, BUG_AGING_STALE_DAYS)).toEqual({
      total: 3,
      open: 2,
      stale: 1,
      avgAgeDays: 11,
      oldestAgeDays: 19,
      staleDays: BUG_AGING_STALE_DAYS,
    });
  });

  it("counts retests only after a reproved or blocked execution of the same case", () => {
    const executions = [
      { id: "e1", caseId: "c1", executedAt: day("2026-01-01"), result: "APROVADO" },
      { id: "e2", caseId: "c1", executedAt: day("2026-01-02"), result: "REPROVADO" },
      { id: "e3", caseId: "c1", executedAt: day("2026-01-03"), result: "APROVADO" },
      { id: "e4", caseId: "c1", executedAt: day("2026-01-04"), result: "APROVADO" },
      { id: "e5", caseId: "c2", executedAt: day("2026-01-02"), result: "BLOQUEADO" },
      { id: "e6", caseId: "c2", executedAt: day("2026-01-03"), result: "REPROVADO" },
      { id: "e7", caseId: "c3", executedAt: day("2026-01-01"), result: "APROVADO" },
    ];
    expect(retestExecutions(executions).map((e) => e.id)).toEqual(["e3", "e6"]);
    expect(retestRate(executions)).toBe(29);
    expect(retestRate([])).toBe(0);
  });

  it("does not count same-instant executions as retests", () => {
    const instant = day("2026-01-02");
    const executions = [
      { caseId: "c1", executedAt: instant, result: "REPROVADO" },
      { caseId: "c1", executedAt: instant, result: "APROVADO" },
    ];
    expect(retestExecutions(executions)).toHaveLength(0);
  });

  it("keeps qaApprovalRate signature and consistency", () => {
    expect(qaApprovalRate(3, 2, 1)).toBe(50);
    expect(qaApprovalRate(0, 0, 0)).toBe(0);
  });
});
