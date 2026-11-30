import { describe, expect, it } from "vitest";
import {
  buildDedupeKey,
  CI_CHECKS,
  clampIntervalMinutes,
  DEFAULT_AUTOMATIONS,
  isOpenStatus,
  nextRunDate,
  parseWindowDays,
  resolveCiChecks,
} from "@/modules/automations/rules";

describe("automation defaults", () => {
  it("seeds the three default automations", () => {
    expect(DEFAULT_AUTOMATIONS.map((automation) => automation.key)).toEqual([
      "deadline_reminder",
      "bug_escalation",
      "ci_trigger",
    ]);
    expect(DEFAULT_AUTOMATIONS.map((automation) => automation.type)).toEqual([
      "DEADLINE_REMINDER",
      "BUG_ESCALATION",
      "CI_TRIGGER",
    ]);
    expect(DEFAULT_AUTOMATIONS.map((automation) => automation.trigger)).toEqual(["SCHEDULE", "SCHEDULE", "CI"]);
  });

  it("uses a three day window and one/two hour intervals", () => {
    expect(parseWindowDays(DEFAULT_AUTOMATIONS[0].config)).toBe(3);
    expect(DEFAULT_AUTOMATIONS[0].intervalMinutes).toBe(60);
    expect(DEFAULT_AUTOMATIONS[1].intervalMinutes).toBe(120);
    expect(parseWindowDays({ windowDays: -5 })).toBe(3);
    expect(clampIntervalMinutes(0)).toBe(60);
  });

  it("treats completed and cancelled items as terminal", () => {
    expect(isOpenStatus("EM_ANDAMENTO")).toBe(true);
    expect(isOpenStatus("CONCLUIDA")).toBe(false);
    expect(isOpenStatus("CANCELADA")).toBe(false);
  });

  it("builds interval dedupe keys and skips manual dedupe", () => {
    const now = new Date("2026-01-01T12:34:00.000Z");
    const input = { key: "deadline_reminder", intervalMinutes: 60 };
    const scheduleKey = buildDedupeKey({ ...input, trigger: "SCHEDULE" }, now);
    expect(scheduleKey).toMatch(/^deadline_reminder:schedule:\d+$/);
    expect(buildDedupeKey({ ...input, trigger: "SCHEDULE" }, new Date(now.getTime() + 60_000))).toBe(scheduleKey);
    expect(buildDedupeKey({ ...input, trigger: "SCHEDULE" }, new Date(now.getTime() + 3_600_000))).not.toBe(scheduleKey);
    expect(buildDedupeKey({ ...input, trigger: "CI" }, now)).toMatch(/^deadline_reminder:ci:\d+$/);
    expect(buildDedupeKey({ ...input, trigger: "MANUAL" }, now)).toBeNull();
    expect(nextRunDate(now, 60).toISOString()).toBe("2026-01-01T13:34:00.000Z");
  });

  it("declares local CI checks without external webhooks", () => {
    const checks = resolveCiChecks(DEFAULT_AUTOMATIONS[2].config);
    expect(checks.map((check) => check.name)).toEqual(["lint", "typecheck", "test", "test:integration", "build"]);
    expect(checks).toEqual(CI_CHECKS.map((check) => ({ ...check })));
    expect(resolveCiChecks({ checks: ["lint", { name: "build", command: "npm run build" }] })).toHaveLength(2);
  });
});
