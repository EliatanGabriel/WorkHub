import { describe, expect, it } from "vitest";
import { demandFormSchema } from "@/lib/validations/demand";
import { milestoneFormSchema } from "@/lib/validations/project";
import { taskDependencyFormSchema, taskFormSchema } from "@/lib/validations/organization";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("planning form validation", () => {
  it("keeps legacy demand/task fields optional", () => {
    expect(demandFormSchema.safeParse({ title: "Demanda legada", type: "TAREFA" }).success).toBe(true);
    expect(taskFormSchema.safeParse({ title: "Tarefa legada" }).success).toBe(true);
  });

  it("accepts planning fields on demands and tasks", () => {
    const demand = demandFormSchema.parse({ title: "Demanda nova", type: "BUG", assigneeId: id(1), milestoneId: id(2) });
    expect(demand.assigneeId).toBe(id(1));
    expect(demand.milestoneId).toBe(id(2));

    const task = taskFormSchema.parse({ title: "Tarefa nova", demandId: id(3), milestoneId: id(2), assigneeId: id(1), parentTaskId: id(4) });
    expect(task.demandId).toBe(id(3));
    expect(task.parentTaskId).toBe(id(4));
  });

  it("rejects invalid ids and dependency self-reference shape", () => {
    expect(demandFormSchema.safeParse({ title: "Demanda", type: "BUG", assigneeId: "not-an-id" }).success).toBe(false);
    expect(taskDependencyFormSchema.safeParse({ fromTaskId: id(1), toTaskId: id(2), type: "INVALIDO" }).success).toBe(false);
    expect(taskDependencyFormSchema.parse({ fromTaskId: id(1), toTaskId: id(2) }).type).toBe("FINISH_TO_START");
  });

  it("validates milestone kind and status", () => {
    const milestone = milestoneFormSchema.parse({ projectId: id(1), name: "Sprint 1", kind: "SPRINT" });
    expect(milestone.status).toBe("PLANEJADA");
    expect(milestoneFormSchema.safeParse({ projectId: id(1), name: "X", kind: "BUG" }).success).toBe(false);
  });
});
