import { describe, expect, it } from "vitest";
import { countBy, fillCounts, groupByDay, inDateRange, latestExecutionByCase, qaApprovalRate } from "@/modules/reports/calculations";

describe("report calculations", () => {
  it("computes approval rate and excludes non-executed from numerator by formula", () => {
    expect(qaApprovalRate(3, 2, 1)).toBe(50); // NAO_EXECUTADO excluded from denominator
    expect(qaApprovalRate(0, 0, 0)).toBe(0);
  });

  it("filters by date range inclusively", () => {
    const from = new Date("2026-01-01T00:00:00");
    const to = new Date("2026-01-31T23:59:59.999");
    expect(inDateRange(new Date("2026-01-10T12:00:00"), { from, to })).toBe(true);
    expect(inDateRange(new Date("2025-12-31T23:59:59"), { from, to })).toBe(false);
  });

  it("aggregates counts and fills missing keys", () => {
    const counts = countBy([{s:"A"},{s:"A"},{s:"B"}], x=>x.s);
    expect(fillCounts(counts, ["A","B","C"])).toEqual([{key:"A",count:2},{key:"B",count:1},{key:"C",count:0}]);
  });

  it("groups by day within filter", () => {
    const rows = [{d:new Date("2026-01-01T10:00:00")},{d:new Date("2026-01-01T15:00:00")},{d:new Date("2026-02-01T10:00:00")}];
    expect(groupByDay(rows, r=>r.d, { from:new Date("2026-01-01T00:00:00"), to:new Date("2026-01-31T23:59:59.999") })).toEqual([{date:"2026-01-01",count:2}]);
  });

  it("uses latest execution per case for last-result metrics", () => {
    const rows = [
      { caseId:"c1", executedAt:new Date("2026-01-01"), result:"REPROVADO" },
      { caseId:"c1", executedAt:new Date("2026-01-02"), result:"APROVADO" },
      { caseId:"c2", executedAt:new Date("2026-01-01"), result:"BLOQUEADO" },
    ];
    const latest = latestExecutionByCase(rows);
    expect(latest).toHaveLength(2);
    expect(latest.find(r=>r.caseId==="c1")?.result).toBe("APROVADO");
  });
});
