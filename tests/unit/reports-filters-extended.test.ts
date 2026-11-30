import { describe, expect, it } from "vitest";
import { hasReportFilters, parseReportFilters } from "@/modules/reports/filters";

describe("extended report filters", () => {
  it("parses QA filters from the querystring", () => {
    const f = parseReportFilters({
      planId: "plan-1",
      suiteId: "suite-1",
      caseId: "case-1",
      projectVersionId: "version-1",
      platform: "ANDROID",
      demandId: "demand-1",
      bugOnly: "true",
    });
    expect(f.planId).toBe("plan-1");
    expect(f.suiteId).toBe("suite-1");
    expect(f.caseId).toBe("case-1");
    expect(f.projectVersionId).toBe("version-1");
    expect(f.platform).toBe("ANDROID");
    expect(f.demandId).toBe("demand-1");
    expect(f.bugOnly).toBe(true);
    expect(hasReportFilters(f)).toBe(true);
  });

  it("keeps the original filters and ignores unfilled values", () => {
    const f = parseReportFilters({ from: "2026-01-01", projectId: "p1", status: "CONCLUIDA", priority: "ALTA", type: "BUG", planId: "", bugOnly: "false" });
    expect(f.from?.toISOString().slice(0, 10)).toBe("2026-01-01");
    expect(f.projectId).toBe("p1");
    expect(f.status).toBe("CONCLUIDA");
    expect(f.priority).toBe("ALTA");
    expect(f.type).toBe("BUG");
    expect(f.planId).toBeUndefined();
    expect(f.bugOnly).toBe(false);
  });

  it("detects each new filter individually and accepts 1 as true", () => {
    const keys = ["planId", "suiteId", "caseId", "projectVersionId", "platform", "demandId"] as const;
    for (const key of keys) expect(hasReportFilters(parseReportFilters({ [key]: "x" }))).toBe(true);
    expect(parseReportFilters({ bugOnly: "1" }).bugOnly).toBe(true);
    expect(hasReportFilters(parseReportFilters({ bugOnly: "0", planId: "" }))).toBe(false);
  });
});
