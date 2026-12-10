import { describe, expect, it } from "vitest";
import {
  comparePeriods,
  normalizeAnalyticsPeriod,
  rateOrNull,
  resolveAnalyticsPeriod,
} from "@/modules/dashboard/service";

describe("normalizeAnalyticsPeriod", () => {
  it("accepts 7d / 90d / custom", () => {
    expect(normalizeAnalyticsPeriod("7d")).toBe("7d");
    expect(normalizeAnalyticsPeriod("90d")).toBe("90d");
    expect(normalizeAnalyticsPeriod("custom")).toBe("custom");
  });
  it("defaults to 30d", () => {
    expect(normalizeAnalyticsPeriod()).toBe("30d");
    expect(normalizeAnalyticsPeriod("")).toBe("30d");
    expect(normalizeAnalyticsPeriod("nonsense")).toBe("30d");
    expect(normalizeAnalyticsPeriod("14d")).toBe("30d");
  });
});

describe("comparePeriods", () => {
  it("computes delta, percent and trend with sufficient data", () => {
    const r = comparePeriods(15, 10);
    expect(r.current).toBe(15);
    expect(r.previous).toBe(10);
    expect(r.delta).toBe(5);
    expect(r.percent).toBe(50);
    expect(r.trend).toBe("up");
    expect(r.hasSufficientData).toBe(true);
  });
  it("negative change", () => {
    const r = comparePeriods(8, 10);
    expect(r.delta).toBe(-2);
    expect(r.percent).toBe(-20);
    expect(r.trend).toBe("down");
  });
  it("flat when equal", () => {
    const r = comparePeriods(5, 5);
    expect(r.percent).toBe(0);
    expect(r.trend).toBe("flat");
    expect(r.hasSufficientData).toBe(true);
  });
  it("no percent when previous is zero (no invented percentages)", () => {
    const r = comparePeriods(5, 0);
    expect(r.percent).toBeNull();
    expect(r.hasSufficientData).toBe(false);
    expect(r.delta).toBe(5);
    expect(r.trend).toBe("up");
  });
  it("no percent when both zero", () => {
    const r = comparePeriods(0, 0);
    expect(r.percent).toBeNull();
    expect(r.hasSufficientData).toBe(false);
    expect(r.trend).toBe("flat");
  });
});

describe("rateOrNull", () => {
  it("rounds percent when denominator > 0", () => {
    expect(rateOrNull(1, 4)).toBe(25);
    expect(rateOrNull(1, 3)).toBe(33);
    expect(rateOrNull(2, 3)).toBe(67);
    expect(rateOrNull(0, 4)).toBe(0);
  });
  it("returns null when denominator is 0 (no invalid percent)", () => {
    expect(rateOrNull(0, 0)).toBeNull();
    expect(rateOrNull(5, 0)).toBeNull();
  });
});

describe("resolveAnalyticsPeriod", () => {
  const now = new Date(2026, 11, 9, 15, 30); // Dec 9 2026 15:30 local

  it("7d: inclusive last 7 days ending end of today", () => {
    const p = resolveAnalyticsPeriod({ period: "7d" }, now);
    expect(toDateKey(p.start)).toBe("2026-12-03");
    expect(toDateKey(p.end)).toBe("2026-12-09");
    expect(p.periodDays).toBe(7);
    expect(p.period).toBe("7d");
    expect(p.periodLabel).toBe("Últimos 7 dias");
  });

  it("30d default", () => {
    const p = resolveAnalyticsPeriod({ period: "30d" }, now);
    expect(toDateKey(p.start)).toBe("2026-11-10");
    expect(toDateKey(p.end)).toBe("2026-12-09");
    expect(p.periodDays).toBe(30);
  });

  it("90d", () => {
    const p = resolveAnalyticsPeriod({ period: "90d" }, now);
    expect(toDateKey(p.start)).toBe("2026-09-11");
    expect(p.periodDays).toBe(90);
  });

  it("previous period is equal-length immediately before start", () => {
    const p = resolveAnalyticsPeriod({ period: "7d" }, now);
    expect(toDateKey(p.previousStart)).toBe("2026-11-26");
    expect(toDateKey(p.previousEnd)).toBe("2026-12-02");
    expect(p.previousEnd.getTime()).toBe(p.start.getTime() - 1);
    expect(p.previousStart.getTime()).toBe(p.previousEnd.getTime() - p.periodDays * 24 * 60 * 60 * 1000 + 1);
  });

  it("custom period inclusive, from/to date keys", () => {
    const p = resolveAnalyticsPeriod({ period: "custom", from: "2026-12-01", to: "2026-12-05" }, now);
    expect(toDateKey(p.start)).toBe("2026-12-01");
    expect(toDateKey(p.end)).toBe("2026-12-05");
    expect(p.end.getHours()).toBe(23);
    expect(p.periodDays).toBe(5);
    expect(p.periodLabel).toBe("Personalizado");
    expect(p.startLabel).toBe("01/12/2026");
    expect(p.endLabel).toBe("05/12/2026");
    expect(p.selectedRangeLabel).toBe("01/12/2026 – 05/12/2026");
    expect(toDateKey(p.previousStart)).toBe("2026-11-26");
    expect(toDateKey(p.previousEnd)).toBe("2026-11-30");
  });

  it("custom swaps inverted range", () => {
    const p = resolveAnalyticsPeriod({ period: "custom", from: "2026-12-05", to: "2026-12-01" }, now);
    expect(toDateKey(p.start)).toBe("2026-12-01");
    expect(toDateKey(p.end)).toBe("2026-12-05");
  });

  it("custom falls back to sane defaults when invalid", () => {
    const p = resolveAnalyticsPeriod({ period: "custom", from: "nope", to: null }, now);
    expect(toDateKey(p.start)).toBe("2026-11-10");
    expect(toDateKey(p.end)).toBe("2026-12-09");
  });
});

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
