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

  it("detects empty filters", () => {
    expect(hasReportFilters(parseReportFilters({}))).toBe(false);
  });
});
