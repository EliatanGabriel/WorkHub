import { describe, expect, it } from "vitest";
import { horizonFrom, planBugEscalation, selectDueReminders } from "@/modules/automations/rules";

const now = new Date("2026-06-15T12:00:00.000Z");
const days = (offset: number) => new Date(now.getTime() + offset * 86_400_000);

describe("automation handler rules", () => {
  it("selects open items due inside the reminder window", () => {
    const items = [
      { id: "overdue", title: "Atrasada", status: "A_FAZER", dueDate: days(-1) },
      { id: "soon", title: "Próxima", status: "EM_ANDAMENTO", dueDate: days(2) },
      { id: "far", title: "Distante", status: "A_FAZER", dueDate: days(10) },
      { id: "done", title: "Concluída", status: "CONCLUIDA", dueDate: days(1) },
      { id: "undated", title: "Sem prazo", status: "A_FAZER", dueDate: null },
    ];
    const reminders = selectDueReminders(items, now, 3);
    expect(reminders.map((item) => item.id)).toEqual(["overdue", "soon"]);
    expect(reminders[0].overdue).toBe(true);
    expect(reminders[1].overdue).toBe(false);
    expect(horizonFrom(now, 3).toISOString()).toBe("2026-06-18T12:00:00.000Z");
  });

  it("plans priority promotion and bug creation for escalations", () => {
    const plan = planBugEscalation({
      now,
      promotePriority: true,
      maxBugs: 2,
      bugs: [
        { id: "bug-1", title: "Bug crítico", priority: "CRITICA", status: "BACKLOG", dueDate: days(-1) },
        { id: "bug-2", title: "Bug alto", priority: "ALTA", status: "A_FAZER", dueDate: days(-2) },
        { id: "bug-3", title: "Bug concluído", priority: "ALTA", status: "CONCLUIDA", dueDate: days(-3) },
        { id: "bug-4", title: "Bug futuro", priority: "ALTA", status: "BACKLOG", dueDate: days(2) },
      ],
      failedExecutions: [
        { id: "exec-1", demandId: null, result: "REPROVADO", title: "Login", observations: "Falha no login" },
        { id: "exec-2", demandId: "bug-1", result: "REPROVADO", title: "Já vinculado" },
        { id: "exec-3", demandId: null, result: "APROVADO", title: "Ok" },
        { id: "exec-4", demandId: null, result: "REPROVADO", code: "QA-TC-010" },
        { id: "exec-5", demandId: null, result: "REPROVADO", title: "Excedente" },
      ],
    });
    expect(plan.escalate.map((item) => item.id)).toEqual(["bug-1"]);
    expect(plan.promote.map((item) => item.id)).toEqual(["bug-2"]);
    expect(plan.createBugs.map((item) => item.executionId)).toEqual(["exec-1", "exec-4"]);
    expect(plan.createBugs[0]).toMatchObject({ title: "Bug QA: Login", description: "Falha no login" });
    expect(plan.createBugs[1].title).toBe("Bug QA: QA-TC-010");
  });

  it("respects disabled priority promotion", () => {
    const plan = planBugEscalation({
      now,
      promotePriority: false,
      bugs: [{ id: "bug-1", title: "Bug alto", priority: "ALTA", status: "BACKLOG", dueDate: days(-1) }],
      failedExecutions: [],
    });
    expect(plan.promote).toEqual([]);
    expect(plan.escalate).toEqual([]);
    expect(plan.createBugs).toEqual([]);
  });
});
