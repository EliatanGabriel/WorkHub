import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let metrics: typeof import("@/modules/metrics/service");
let priorities: typeof import("@/modules/priorities/service");
let assistant: typeof import("@/modules/assistant/service");

const PROJECT_ID = "22222222-2222-4222-8222-222222222222";

beforeAll(async () => {
  freshTestDb("priorities-health");
  await resetModules();
  db = (await import("@/lib/db/client")).db;
  await (await import("@/lib/db/client")).dbReady;
  schema = await import("@/lib/db/schema");
  metrics = await import("@/modules/metrics/service");
  priorities = await import("@/modules/priorities/service");
  assistant = await import("@/modules/assistant/service");
});

afterAll(async () => {
  (await import("@/lib/db/client")).libsqlClient.close();
});

async function seed() {
  const now = new Date();
  const day = 86_400_000;
  await db.insert(schema.projects).values({ id: PROJECT_ID, name: "Projeto Saúde", identifier: "PSAU", status: "active", endDate: new Date(now.getTime() - day), technologies: [], createdAt: now, updatedAt: now });
  await db.insert(schema.demands).values([
    { id: "bug-urg", title: "Bug urgente parado", type: "BUG", priority: "URGENTE", severity: "CRITICAL", status: "EM_ANDAMENTO", dueDate: new Date(now.getTime() - 2 * day), projectId: PROJECT_ID, updatedAt: new Date(now.getTime() - 20 * day), createdAt: now },
    { id: "dem-stale", title: "Demanda parada", type: "MELHORIA", priority: "MEDIA", status: "EM_ANDAMENTO", projectId: PROJECT_ID, updatedAt: new Date(now.getTime() - 20 * day), createdAt: now },
    { id: "dem-futura", title: "Demanda futura", type: "IMPLEMENTACAO", priority: "BAIXA", status: "BACKLOG", dueDate: new Date(now.getTime() + 30 * day), projectId: PROJECT_ID, updatedAt: now, createdAt: now },
  ]);
  await db.insert(schema.bugDetails).values({ demandId: "bug-urg", status: "EM_DESENVOLVIMENTO", createdAt: now, updatedAt: now });
  await db.insert(schema.tasks).values([
    { id: "task-overdue", title: "Tarefa atrasada", type: "PROFISSIONAL", priority: "ALTA", status: "A_FAZER", dueDate: new Date(now.getTime() - day), projectId: PROJECT_ID, createdAt: now, updatedAt: now },
  ]);
  const { projectStages } = await import("@/lib/db/schema/project-planning");
  await db.insert(projectStages).values({ id: crypto.randomUUID(), projectId: PROJECT_ID, name: "Etapa atrasada", startDate: new Date(now.getTime() - 10 * day), endDate: new Date(now.getTime() - day), status: "EM_ANDAMENTO", priority: "ALTA", position: 0, createdAt: now, updatedAt: now });
  await db.insert(schema.qaPlans).values({ id: "qp-h", projectId: PROJECT_ID, name: "Plano saúde", status: "ATIVO", createdAt: now, updatedAt: now });
  await db.insert(schema.qaCases).values({ id: "qc-h", code: "HC-1", title: "Caso saúde", projectId: PROJECT_ID, planId: "qp-h", suiteId: null, steps: [], checklist: [], priority: "MEDIA", status: "ATIVO", createdAt: now, updatedAt: now });
  await db.insert(schema.qaExecutions).values({ id: "qe-h", caseId: "qc-h", planId: "qp-h", executedAt: now, result: "REPROVADO", platform: "WEB", checklistResult: [], isRetest: false, createdAt: now });
}

describe("priorities and project health", () => {
  beforeEach(async () => {
    const { projectStages } = await import("@/lib/db/schema/project-planning");
    await db.delete(schema.qaExecutions);
    await db.delete(schema.qaCases);
    await db.delete(schema.qaPlans);
    await db.delete(projectStages);
    await db.delete(schema.tasks);
    await db.delete(schema.bugDetails);
    await db.delete(schema.demands);
    await db.delete(schema.projects);
    await seed();
  });

  it("prioritiza bug urgente atrasado/parado no topo com motivos", async () => {
    const items = await priorities.getPriorityItems({ projectId: PROJECT_ID, limit: 10 });
    expect(items.length).toBeGreaterThan(0);
    const top = items[0];
    expect(top.id).toBe("bug-urg");
    expect(top.kind).toBe("demand");
    expect(top.level).toBe("critical");
    expect(top.score).toBeGreaterThanOrEqual(40 + 30 + 12 + 10);
    expect(top.reasons.join(" ")).toContain("Atrasada");
    expect(top.reasons.join(" ")).toContain("Sem atualização");
    expect(top.href).toBe("/bugs/bug-urg");
  });

  it("filtra por tipo e não duplica itens", async () => {
    const tasksOnly = await priorities.getPriorityItems({ kind: "task" });
    expect(tasksOnly.every((i) => i.kind === "task")).toBe(true);
    const all = await priorities.getPriorityItems({ limit: 100 });
    const keys = all.map((i) => `${i.kind}:${i.id}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(all.some((i) => i.kind === "stage")).toBe(true);
    expect(all.some((i) => i.kind === "qa_execution")).toBe(true);
  });

  it("saúde do projeto penaliza fatores reais e classifica", async () => {
    const health = await metrics.getProjectHealth(PROJECT_ID);
    expect(health).not.toBeNull();
    expect(health!.score).not.toBeNull();
    expect(health!.level).toBe("critical");
    const keys = health!.factors.map((f) => f.key);
    expect(keys).toEqual(expect.arrayContaining(["overdueStages", "urgentBugs", "criticalSeverity", "overdueTasks", "projectOverdue"]));
    const list = await metrics.listProjectHealth();
    expect(list.find((h) => h.projectId === PROJECT_ID)?.score).toBe(health!.score);
  });

  it("projeto sem dados é unknown, não crítico", async () => {
    const now = new Date();
    await db.insert(schema.projects).values({ id: crypto.randomUUID(), name: "Vazio", identifier: "VAZ1", status: "not_started", technologies: [], createdAt: now, updatedAt: now });
    const empty = (await metrics.listProjectHealth()).find((h) => h.projectName === "Vazio");
    expect(empty?.level).toBe("unknown");
    expect(empty?.score).toBeNull();
  });

  it("assistente responde prioridades/risco/projeto específico com dados reais", async () => {
    const urgent = await assistant.answerAssistantQuestion("Quais são os itens mais urgentes?");
    expect(urgent.answer.toLowerCase()).toContain("bug urgente");
    expect(urgent.links.some((l) => l.href === "/bugs/bug-urg")).toBe(true);

    const risk = await assistant.answerAssistantQuestion("Quais projetos estão em risco?");
    expect(risk.answer).toContain("Projeto Saúde");

    const specific = await assistant.answerAssistantQuestion("Como está o Projeto Saúde?");
    expect(specific.answer).toContain("Projeto Saúde");
    expect(specific.answer.toLowerCase()).toContain("bug(s) aberto(s)");
  });
});
