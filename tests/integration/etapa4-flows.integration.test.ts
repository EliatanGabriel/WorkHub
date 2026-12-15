import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";
import { eq } from "drizzle-orm";
import { demandHref } from "@/lib/demands";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let demandsSvc: typeof import("@/modules/demands/service");
let templatesSvc: typeof import("@/modules/templates/service");
let ideasSvc: typeof import("@/modules/ideas/service");
let inboxSvc: typeof import("@/modules/inbox/service");
let planningSvc: typeof import("@/modules/project-planning/service");
let qaSvc: typeof import("@/modules/qa/service");
let workflowsSvc: typeof import("@/modules/workflows/service");
let tasksSvc: typeof import("@/modules/tasks/service");

beforeAll(async () => {
  freshTestDb("etapa4-flows");
  await resetModules();
  db = (await import("@/lib/db/client")).db;
  await (await import("@/lib/db/client")).dbReady;
  schema = await import("@/lib/db/schema");
  demandsSvc = await import("@/modules/demands/service");
  templatesSvc = await import("@/modules/templates/service");
  ideasSvc = await import("@/modules/ideas/service");
  inboxSvc = await import("@/modules/inbox/service");
  planningSvc = await import("@/modules/project-planning/service");
  qaSvc = await import("@/modules/qa/service");
  workflowsSvc = await import("@/modules/workflows/service");
  tasksSvc = await import("@/modules/tasks/service");
});

afterAll(async () => {
  (await import("@/lib/db/client")).libsqlClient.close();
});

async function seedProject(id = PROJECT_ID) {
  const now = new Date();
  await db.insert(schema.projects).values({ id, name: `P-${id}`, identifier: id.toUpperCase(), status: "active", technologies: [], createdAt: now, updatedAt: now });
}

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

describe("etapa4 flows", () => {
  beforeEach(async () => {
    await db.delete(schema.calendarEvents);
    await db.delete(schema.qaExecutions);
    await db.delete(schema.qaCases);
    await db.delete(schema.qaSuites);
    await db.delete(schema.qaPlans);
    await db.delete(schema.taskChecklists);
    await db.delete(schema.tasks);
    await db.delete(schema.bugHistory);
    await db.delete(schema.bugDetails);
    await db.delete(schema.demandChecklists);
    await db.delete(schema.demands);
    await db.delete(schema.inboxItems);
    await db.delete(schema.projectIdeas);
    await db.delete(schema.templates);
    await db.delete(schema.projectFeatures);
    await db.delete(schema.projectStages);
    await db.delete(schema.workflowStages);
    await db.delete(schema.projects);
    await seedProject();
  });

  it("demanda BUG nasce com bug_details; não-BUG sem detalhes e com href correto", async () => {
    const bugId = await demandsSvc.createDemand({ title: "Bug via service", type: "BUG", priority: "ALTA", status: "BACKLOG", projectId: PROJECT_ID } as never);
    const [details] = await db.select().from(schema.bugDetails).where(eq(schema.bugDetails.demandId, bugId));
    expect(details.status).toBe("ABERTO");
    expect(demandHref({ id: bugId, type: "BUG" })).toBe(`/bugs/${bugId}`);

    const melhoriaId = await demandsSvc.createDemand({ title: "Melhoria via service", type: "MELHORIA", priority: "MEDIA", status: "BACKLOG", projectId: PROJECT_ID } as never);
    const melhoriaDetails = await db.select().from(schema.bugDetails).where(eq(schema.bugDetails.demandId, melhoriaId));
    expect(melhoriaDetails).toHaveLength(0);
    expect(demandHref({ id: melhoriaId, type: "MELHORIA" })).toBe(`/demands/${melhoriaId}`);

    const fetched = await demandsSvc.getDemandById(melhoriaId);
    expect(fetched?.demand.type).toBe("MELHORIA");
  });

  it("templates instanciam a entidade do seu tipo", async () => {
    const now = new Date();
    void now;
    await templatesSvc.createTemplate({ kind: "DEMAND", name: "Bug Report", description: "", payload: JSON.stringify({ title: "Bug do modelo", description: "detalhes", type: "BUG", priority: "ALTA" }) } as never);
    await templatesSvc.createTemplate({ kind: "TEST_PLAN", name: "Plano modelo", description: "", payload: JSON.stringify({ objective: "cobrir" }) } as never);
    await templatesSvc.createTemplate({ kind: "CHECKLIST", name: "Checklist modelo", description: "", payload: JSON.stringify([{ title: "Item um", done: false }, { title: "Item dois", done: true }]) } as never);
    const [tplBug] = await db.select().from(schema.templates).where(eq(schema.templates.name, "Bug Report"));
    const [tplPlan] = await db.select().from(schema.templates).where(eq(schema.templates.name, "Plano modelo"));
    const [tplCheck] = await db.select().from(schema.templates).where(eq(schema.templates.name, "Checklist modelo"));

    const bug = await templatesSvc.instantiateTemplate(tplBug.id, { title: "Bug do modelo" });
    expect(bug.entityType).toBe("demand");
    const [bugDetails] = await db.select().from(schema.bugDetails).where(eq(schema.bugDetails.demandId, bug.entityId));
    expect(bugDetails?.status).toBe("ABERTO");

    await expect(templatesSvc.instantiateTemplate(tplPlan.id, {})).rejects.toThrow(/Selecione um projeto/);
    const plan = await templatesSvc.instantiateTemplate(tplPlan.id, { projectId: PROJECT_ID });
    expect(plan.entityType).toBe("qa_plan");
    const [planRow] = await db.select().from(schema.qaPlans).where(eq(schema.qaPlans.id, plan.entityId));
    expect(planRow?.projectId).toBe(PROJECT_ID);

    const check = await templatesSvc.instantiateTemplate(tplCheck.id, {});
    expect(check.entityType).toBe("task");
    const items = await db.select().from(schema.taskChecklists).where(eq(schema.taskChecklists.taskId, check.entityId));
    expect(items).toHaveLength(2);
  });

  it("conversões são idempotentes: ideia→demanda, inbox por tipo, feature→tarefa", async () => {
    const ideaId = await ideasSvc.createIdea({ title: "Ideia X", content: "conteúdo", projectId: PROJECT_ID, status: "NOVA", priority: "ALTA", tags: "", isFavorite: false } as never);
    const first = await ideasSvc.convertIdeaToDemand(ideaId, "IMPLEMENTACAO" as never);
    const second = await ideasSvc.convertIdeaToDemand(ideaId, "IMPLEMENTACAO" as never);
    expect(second.demandId).toBe(first.demandId);
    expect(second.duplicate).toBe(true);
    const [ideaRow] = await db.select().from(schema.projectIdeas).where(eq(schema.projectIdeas.id, ideaId));
    expect(ideaRow.status).toBe("APROVADA");

    const inboxIdea = await inboxSvc.createInboxItem({ kind: "IDEA", title: "Captura ideia", content: "c", projectId: PROJECT_ID, dueDate: "" } as never);
    const convIdea = await inboxSvc.convertInboxItem(inboxIdea);
    expect(convIdea.target).toBe("idea");
    await expect(inboxSvc.convertInboxItem(inboxIdea)).rejects.toThrow(/já foi convertido/);

    const inboxNote = await inboxSvc.createInboxItem({ kind: "NOTE", title: "Nota doc", content: "texto", projectId: PROJECT_ID, dueDate: "" } as never);
    const convNote = await inboxSvc.convertInboxItem(inboxNote);
    expect(convNote.target).toBe("project_document");

    const featureId = await planningSvc.createFeature({ projectId: PROJECT_ID, name: "Func X", description: "desc", objective: "obj", priority: "ALTA", status: "PLANEJADA", requirements: "", technicalNotes: "" } as never);
    const task1 = await planningSvc.convertFeatureToTask(featureId);
    const task2 = await planningSvc.convertFeatureToTask(featureId);
    expect(task2.taskId).toBe(task1.taskId);
    expect(task2.duplicate).toBe(true);
  });

  it("QA: lote não conclui antes de executar; bug do QA nasce completo", async () => {
    const now = new Date();
    await db.insert(schema.qaPlans).values({ id: "qp1", projectId: PROJECT_ID, name: "Plano", status: "ATIVO", createdAt: now, updatedAt: now });
    await db.insert(schema.qaCases).values([
      { id: "qc1", code: "QC-1", title: "Caso 1", projectId: PROJECT_ID, planId: "qp1", suiteId: null, steps: [{ order: 1, action: "Abrir tela", expected: "OK" }], checklist: [{ title: "Item", done: false }], priority: "MEDIA", status: "ATIVO", createdAt: now, updatedAt: now },
      { id: "qc2", code: "QC-2", title: "Caso 2", projectId: PROJECT_ID, planId: "qp1", suiteId: null, steps: [], checklist: [], priority: "MEDIA", status: "ATIVO", createdAt: now, updatedAt: now },
    ]);

    const batch = await qaSvc.createQaExecutionBatch({ planId: "qp1", name: "Lote" } as never);
    expect(batch.executedCases).toBe(0);
    expect(batch.totalCases).toBe(2);
    let [run] = await db.select().from(schema.qaRuns).where(eq(schema.qaRuns.id, batch.runId));
    expect(run.status).toBe("EM_ANDAMENTO");
    expect(run.executedCases).toBe(0);

    const executions = await db.select().from(schema.qaExecutions).where(eq(schema.qaExecutions.runId, batch.runId));
    expect(executions).toHaveLength(2);
    for (const execution of executions) {
      await qaSvc.updateQaExecutionResult(execution.id, { result: "APROVADO" });
    }
    [run] = await db.select().from(schema.qaRuns).where(eq(schema.qaRuns.id, batch.runId));
    expect(run.executedCases).toBe(2);
    expect(run.status).toBe("CONCLUIDA");

    await db.insert(schema.qaExecutions).values({ id: "qe-fail", caseId: "qc1", planId: "qp1", executedAt: now, result: "REPROVADO", platform: "WEB", checklistResult: [], isRetest: false, createdAt: now });
    const bug = await qaSvc.createBugFromExecution("qe-fail", { title: "Bug do QA", priority: "ALTA" });
    expect(bug.duplicate).toBe(false);
    const [details] = await db.select().from(schema.bugDetails).where(eq(schema.bugDetails.demandId, bug.demandId));
    expect(details.status).toBe("ABERTO");
    const [demandRow] = await db.select().from(schema.demands).where(eq(schema.demands.id, bug.demandId));
    expect(demandRow.type).toBe("BUG");
    expect(demandRow.severity).toBe("HIGH");
  });

  it("workflow: etapa atribuída persiste e sincroniza status (demanda e tarefa)", async () => {
    const firstStage = await workflowsSvc.createWorkflowStage({ projectId: "", entityType: "DEMAND", name: "Triagem", color: "#64748b", isFinal: false } as never);
    const finalStage = await workflowsSvc.createWorkflowStage({ projectId: "", entityType: "DEMAND", name: "Concluído", color: "#16a34a", isFinal: true } as never);
    const bugId = await demandsSvc.createDemand({ title: "Bug wf", type: "BUG", priority: "MEDIA", status: "BACKLOG", projectId: PROJECT_ID } as never);

    await demandsSvc.setDemandWorkflowStage(bugId, finalStage);
    let [demand] = await db.select().from(schema.demands).where(eq(schema.demands.id, bugId));
    expect(demand.workflowStageId).toBe(finalStage);
    expect(demand.status).toBe("CONCLUIDA");
    let [details] = await db.select().from(schema.bugDetails).where(eq(schema.bugDetails.demandId, bugId));
    expect(details.status).toBe("FECHADO");

    await demandsSvc.setDemandWorkflowStage(bugId, firstStage);
    [demand] = await db.select().from(schema.demands).where(eq(schema.demands.id, bugId));
    [details] = await db.select().from(schema.bugDetails).where(eq(schema.bugDetails.demandId, bugId));
    expect(demand.workflowStageId).toBe(firstStage);
    expect(details.status).toBe("ABERTO");

    await workflowsSvc.createWorkflowStage({ projectId: "", entityType: "TASK", name: "A fazer", color: "#64748b", isFinal: false } as never);
    const taskStage = await workflowsSvc.createWorkflowStage({ projectId: "", entityType: "TASK", name: "Em revisão", color: "#2563eb", isFinal: false } as never);
    const taskId = await tasksSvc.createTask({ title: "Tarefa wf", projectId: PROJECT_ID, priority: "MEDIA", status: "A_FAZER", type: "PROFISSIONAL" } as never);
    await tasksSvc.setTaskWorkflowStage(taskId, taskStage);
    const [taskRow] = await db.select().from(schema.tasks).where(eq(schema.tasks.id, taskId));
    expect(taskRow.workflowStageId).toBe(taskStage);
    expect(taskRow.status).toBe("EM_ANDAMENTO");
  });

  it("Gantt: etapas do planejamento são listadas para todos os projetos", async () => {
    await db.insert(schema.projectStages).values({ id: crypto.randomUUID(), projectId: PROJECT_ID, name: "Etapa Gantt", description: "", startDate: new Date("2026-07-01"), endDate: new Date("2026-07-10"), status: "EM_ANDAMENTO", priority: "ALTA", notes: null, position: 0, createdAt: new Date(), updatedAt: new Date() });
    const rows = await planningSvc.listAllProjectStages();
    expect(rows.some((r) => r.stage.name === "Etapa Gantt" && r.project?.id === PROJECT_ID)).toBe(true);
  });
});

describe("qa case code race", () => {
  it("criações concorrentes geram códigos únicos", async () => {
    const now = new Date();
    const planId = crypto.randomUUID();
    await db.insert(schema.qaPlans).values({ id: planId, projectId: PROJECT_ID, name: "Plano race", status: "ATIVO", createdAt: now, updatedAt: now });
    const ids = await Promise.all(
      Array.from({ length: 5 }, (_, i) =>
        qaSvc.createQaCase({ projectId: PROJECT_ID, planId, title: `Caso concorrente ${i}`, steps: [], checklist: [], priority: "MEDIA", status: "ATIVO" } as never),
      ),
    );
    const rows = await db.select().from(schema.qaCases).where(eq(schema.qaCases.planId, planId));
    const codes = rows.map((r) => r.code);
    expect(new Set(codes).size).toBe(5);
    expect(ids).toHaveLength(5);
  });
});
