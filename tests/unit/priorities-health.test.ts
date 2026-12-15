import { describe, expect, it } from "vitest";
import { levelForScore, scorePriorityItem } from "@/modules/priorities/service";
import { classifyProjectHealth, computeProjectHealth } from "@/modules/metrics/service";
import { describeAutomation } from "@/modules/automations/service";

const now = new Date("2026-06-15T15:00:00Z");

describe("scorePriorityItem", () => {
  it("combina prioridade cadastrada, atraso e severidade sem substituir a original", () => {
    const r = scorePriorityItem({
      originalPriority: "URGENTE",
      dueDate: new Date(now.getTime() - 2 * 86_400_000),
      updatedAt: now,
      severity: "CRITICAL",
      now,
    });
    expect(r.score).toBe(40 + 30 + 10);
    expect(r.level).toBe("critical");
    expect(r.reasons).toEqual(expect.arrayContaining(["Prioridade cadastrada URGENTE", "Severidade crítica"]));
    expect(r.reasons.some((x) => x.includes("Atrasada"))).toBe(true);
  });

  it("item parado há 14+ dias ganha bônus de stale", () => {
    const r = scorePriorityItem({
      originalPriority: "MEDIA",
      updatedAt: new Date(now.getTime() - 15 * 86_400_000),
      now,
    });
    expect(r.score).toBe(12 + 12);
    expect(r.level).toBe("medium");
    expect(r.reasons.some((x) => x.includes("Sem atualização"))).toBe(true);
  });

  it("QA reprovada soma bônus próprio", () => {
    const r = scorePriorityItem({ originalPriority: "BAIXA", updatedAt: now, qaResult: "REPROVADO", now });
    expect(r.score).toBe(5 + 20);
    expect(r.reasons).toContain("Execução de QA reprovada");
  });

  it("levelForScore boundaries", () => {
    expect(levelForScore(60)).toBe("critical");
    expect(levelForScore(59)).toBe("high");
    expect(levelForScore(35)).toBe("high");
    expect(levelForScore(18)).toBe("medium");
    expect(levelForScore(17)).toBe("low");
  });
});

describe("classifyProjectHealth", () => {
  it("sem dados é unknown (nunca crítico)", () => {
    expect(classifyProjectHealth(90, 0)).toEqual({ score: null, level: "unknown" });
  });
  it("faixas por penalidade", () => {
    expect(classifyProjectHealth(10, 5)).toEqual({ score: 90, level: "healthy" });
    expect(classifyProjectHealth(30, 5)).toEqual({ score: 70, level: "attention" });
    expect(classifyProjectHealth(60, 5)).toEqual({ score: 40, level: "critical" });
  });

  it("computeProjectHealth soma fatores com tetos", () => {
    const health = computeProjectHealth(
      { id: "p1", name: "P", status: "active", endDate: new Date(now.getTime() - 86_400_000), createdAt: now, updatedAt: now },
      {
        overdueStages: 5,
        totalStages: 2,
        stagesDueByNow: 0,
        stagesCompleted: 0,
        urgentOpenBugs: 1,
        criticalSeverityOpenBugs: 0,
        overdueTasks: 2,
        overdueDemands: 0,
        qaBadRecent: 0,
        lastActivityAt: now,
        activityCount: 10,
        now,
      },
    );
    // overdueStages: min(5*10,30)=30; urgent: 8; overdueTasks: 4; projectOverdue: 15 => 57 -> score 43 critical
    expect(health.score).toBe(43);
    expect(health.level).toBe("critical");
    expect(health.factors.map((f) => f.key)).toEqual(expect.arrayContaining(["overdueStages", "urgentBugs", "overdueTasks", "projectOverdue"]));
  });
});

describe("describeAutomation", () => {
  it("descreve condições e ações reais de cada tipo", () => {
    const deadline = describeAutomation({ type: "DEADLINE_REMINDER", trigger: "SCHEDULE", config: { windowDays: 5 }, intervalMinutes: 60 });
    expect(deadline.triggerLabel).toBe("Agendado");
    expect(deadline.conditions[0]).toContain("5 dia(s)");
    expect(deadline.actions[0]).toContain("não envia notificação");

    const bug = describeAutomation({ type: "BUG_ESCALATION", trigger: "SCHEDULE", config: {}, intervalMinutes: 120 });
    expect(bug.actions[0]).toContain("CRITICA");

    const ci = describeAutomation({ type: "CI_TRIGGER", trigger: "CI", config: {}, intervalMinutes: 60 });
    expect(ci.triggerLabel).toBe("CI");
    expect(ci.actions.join(" ")).toContain("lint");
  });
});
