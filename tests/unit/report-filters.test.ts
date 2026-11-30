import { describe, expect, it } from "vitest";
import { hasReportFilters, parseReportFilters } from "@/modules/reports/filters";

describe("report filters", () => {
  it("parses valid filters and ignores invalid dates", () => {
    const f = parseReportFilters({ from: "2026-01-01", to: "bad", projectId: "p1", status: "EM_ANDAMENTO", priority: "ALTA", type: "BUG" });
    expect(f.from?.toISOString().slice(0,10)).toBe("2026-01-01");
    expect(f.to).toBeUndefined();
    expect(f.projectId).toBe("p1");
    expect(hasReportFilters(f)).toBe(true);
  });

  it("parses the upper bound as the end of the local day", () => {
    const f = parseReportFilters({ to: "2026-01-31" });
    expect(f.to?.getHours()).toBe(23);
    expect(f.to?.getMinutes()).toBe(59);
    expect(f.to?.getSeconds()).toBe(59);
  });

  it("detects empty filters", () => {
    expect(hasReportFilters(parseReportFilters({}))).toBe(false);
  });
});
