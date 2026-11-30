import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, projects, qaCases, qaExecutions, qaPlans, qaSuites } from "@/lib/db/schema";
import { parseDateTimeInput } from "@/lib/dates";
import { qaCaseFormSchema, qaExecutionFormSchema, qaPlanFormSchema, qaSuiteFormSchema, type QaCaseFormValues, type QaExecutionFormValues, type QaPlanFormValues, type QaSuiteFormValues } from "@/lib/validations/qa";

function uid() { return crypto.randomUUID(); }

export async function listQaPlans(filters?: { projectId?: string; status?: string }) {
  const cond = [];
  if (filters?.projectId) cond.push(eq(qaPlans.projectId, filters.projectId));
  if (filters?.status) cond.push(eq(qaPlans.status, filters.status as "RASCUNHO" | "ATIVO" | "CONCLUIDO" | "ARQUIVADO"));
  return db.select({ plan: qaPlans, project: projects }).from(qaPlans)
    .leftJoin(projects, eq(qaPlans.projectId, projects.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(desc(qaPlans.updatedAt));
}

export async function getQaPlanById(id: string) {
  const [row] = await db.select({ plan: qaPlans, project: projects }).from(qaPlans)
    .leftJoin(projects, eq(qaPlans.projectId, projects.id)).where(eq(qaPlans.id, id)).limit(1);
  if (!row) return null;
  const suites = await db.select().from(qaSuites).where(eq(qaSuites.planId, id)).orderBy(qaSuites.sortOrder, qaSuites.createdAt);
  const cases = await db.select({ case: qaCases, suite: qaSuites }).from(qaCases)
    .leftJoin(qaSuites, eq(qaCases.suiteId, qaSuites.id))
    .where(eq(qaCases.planId, id)).orderBy(desc(qaCases.updatedAt));
  return { ...row, suites, cases };
}

export async function createQaPlan(input: QaPlanFormValues) {
  const data = qaPlanFormSchema.parse(input);
  const id = uid(); const now = new Date();
  await db.insert(qaPlans).values({ id, ...data, description: data.description || null, objective: data.objective || null, scope: data.scope || null, preconditions: data.preconditions || null, createdAt: now, updatedAt: now });
  return id;
}

export async function updateQaPlan(id: string, input: QaPlanFormValues) {
  const data = qaPlanFormSchema.parse(input);
  await db.update(qaPlans).set({ ...data, description: data.description || null, objective: data.objective || null, scope: data.scope || null, preconditions: data.preconditions || null, updatedAt: new Date() }).where(eq(qaPlans.id, id));
}

export async function deleteQaPlan(id: string) { await db.delete(qaPlans).where(eq(qaPlans.id, id)); }

export async function createQaSuite(input: QaSuiteFormValues) {
  const data = qaSuiteFormSchema.parse(input);
  const id = uid(); const now = new Date();
  await db.insert(qaSuites).values({ id, planId: data.planId, name: data.name, description: data.description || null, sortOrder: data.sortOrder, createdAt: now, updatedAt: now });
  return id;
}

export async function updateQaSuite(id: string, input: QaSuiteFormValues) {
  const data = qaSuiteFormSchema.parse(input);
  await db.update(qaSuites).set({ name: data.name, description: data.description || null, sortOrder: data.sortOrder, updatedAt: new Date() }).where(eq(qaSuites.id, id));
}

export async function deleteQaSuite(id: string) { await db.delete(qaSuites).where(eq(qaSuites.id, id)); }

async function nextCaseCode(projectId: string) {
  const [proj] = await db.select({ identifier: projects.identifier }).from(projects).where(eq(projects.id, projectId)).limit(1);
  const prefix = (proj?.identifier ?? "QA").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "QA";
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(qaCases).where(eq(qaCases.projectId, projectId));
  const n = Number(row?.count ?? 0) + 1;
  return `${prefix}-TC-${String(n).padStart(3, "0")}`;
}

export async function listQaCases(filters?: { projectId?: string; planId?: string; suiteId?: string }) {
  const cond = [];
  if (filters?.projectId) cond.push(eq(qaCases.projectId, filters.projectId));
  if (filters?.planId) cond.push(eq(qaCases.planId, filters.planId));
  if (filters?.suiteId) cond.push(eq(qaCases.suiteId, filters.suiteId));
  return db.select({ case: qaCases, plan: qaPlans, suite: qaSuites, project: projects }).from(qaCases)
    .leftJoin(qaPlans, eq(qaCases.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaCases.suiteId, qaSuites.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(desc(qaCases.updatedAt));
}

export async function getQaCaseById(id: string) {
  const [row] = await db.select({ case: qaCases, plan: qaPlans, suite: qaSuites, project: projects }).from(qaCases)
    .leftJoin(qaPlans, eq(qaCases.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaCases.suiteId, qaSuites.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .where(eq(qaCases.id, id)).limit(1);
  if (!row) return null;
  const executions = await db.select({ execution: qaExecutions, demand: demands }).from(qaExecutions)
    .leftJoin(demands, eq(qaExecutions.demandId, demands.id))
    .where(eq(qaExecutions.caseId, id)).orderBy(desc(qaExecutions.executedAt), desc(qaExecutions.createdAt));
  return { ...row, executions };
}

export async function createQaCase(input: QaCaseFormValues) {
  const data = qaCaseFormSchema.parse(input);
  const id = uid(); const now = new Date();
  const code = await nextCaseCode(data.projectId);
  await db.insert(qaCases).values({ id, code, title: data.title, description: data.description || null, projectId: data.projectId, planId: data.planId, suiteId: data.suiteId || null, preconditions: data.preconditions || null, steps: data.steps, expectedResult: data.expectedResult || null, priority: data.priority, category: data.category || null, status: data.status, createdAt: now, updatedAt: now });
  return id;
}

export async function updateQaCase(id: string, input: QaCaseFormValues) {
  const data = qaCaseFormSchema.parse(input);
  await db.update(qaCases).set({ title: data.title, description: data.description || null, projectId: data.projectId, planId: data.planId, suiteId: data.suiteId || null, preconditions: data.preconditions || null, steps: data.steps, expectedResult: data.expectedResult || null, priority: data.priority, category: data.category || null, status: data.status, updatedAt: new Date() }).where(eq(qaCases.id, id));
}

export async function createQaExecution(input: QaExecutionFormValues) {
  const data = qaExecutionFormSchema.parse(input);
  const [c] = await db.select().from(qaCases).where(eq(qaCases.id, data.caseId)).limit(1);
  if (!c) throw new Error("Caso não encontrado");
  const id = uid(); const now = new Date();
  await db.insert(qaExecutions).values({ id, caseId: c.id, planId: c.planId, suiteId: c.suiteId, executedAt: parseDateTimeInput(data.executedAt) ?? now, testedVersion: data.testedVersion || null, gitBranch: data.gitBranch || null, environment: data.environment || null, platform: data.platform, observations: data.observations || null, result: data.result, demandId: null, createdAt: now });
  return id;
}

export async function getQaExecutionById(id: string) {
  const [row] = await db.select({ execution: qaExecutions, case: qaCases, plan: qaPlans, suite: qaSuites, project: projects, demand: demands }).from(qaExecutions)
    .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
    .leftJoin(qaPlans, eq(qaExecutions.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaExecutions.suiteId, qaSuites.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .leftJoin(demands, eq(qaExecutions.demandId, demands.id))
    .where(eq(qaExecutions.id, id)).limit(1);
  return row ?? null;
}

export async function listQaExecutions(filters?: { caseId?: string; planId?: string; projectId?: string; from?: Date; to?: Date; limit?: number }) {
  const cond = [];
  if (filters?.caseId) cond.push(eq(qaExecutions.caseId, filters.caseId));
  if (filters?.planId) cond.push(eq(qaExecutions.planId, filters.planId));
  if (filters?.projectId) cond.push(eq(qaCases.projectId, filters.projectId));
  if (filters?.from) cond.push(gte(qaExecutions.executedAt, filters.from));
  if (filters?.to) cond.push(lte(qaExecutions.executedAt, filters.to));
  const query = db.select({ execution: qaExecutions, case: qaCases, plan: qaPlans, project: projects, demand: demands }).from(qaExecutions)
    .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
    .leftJoin(qaPlans, eq(qaExecutions.planId, qaPlans.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .leftJoin(demands, eq(qaExecutions.demandId, demands.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(desc(qaExecutions.executedAt), desc(qaExecutions.createdAt));
  return filters?.limit ? query.limit(filters.limit) : query;
}

export async function createBugFromExecution(executionId: string, input: { title: string; description?: string; priority: "BAIXA" | "MEDIA" | "ALTA" | "CRITICA" }) {
  const [row] = await db.select({ execution: qaExecutions, case: qaCases, project: projects }).from(qaExecutions)
    .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .where(eq(qaExecutions.id, executionId)).limit(1);
  if (!row || !row.case) throw new Error("Execução não encontrada");
  if (row.execution.result !== "REPROVADO") throw new Error("Apenas execuções reprovadas podem gerar bug");
  if (row.execution.demandId) return { demandId: row.execution.demandId, duplicate: true };
  const qaCase = row.case;
  const now = new Date();
  const demandId = uid();
  await db.transaction(async (tx) => {
    await tx.insert(demands).values({
      id: demandId,
      title: input.title,
      description: input.description || null,
      type: "BUG",
      projectId: qaCase.projectId,
      priority: input.priority,
      status: "BACKLOG",
      acceptanceCriteria: null,
      technicalNotes: `Origem QA: case ${qaCase.code}, execution ${executionId}`,
      createdById: null,
      createdAt: now,
      updatedAt: now,
    });
    await tx.update(qaExecutions).set({ demandId }).where(eq(qaExecutions.id, executionId));
  });
  return { demandId, duplicate: false };
}

export async function getQaDashboard(filters?: { projectId?: string; from?: Date; to?: Date }) {
  const cond = [];
  if (filters?.projectId) cond.push(eq(qaCases.projectId, filters.projectId));
  const whereCase = cond.length ? and(...cond) : undefined;
  const [caseTotals] = await db.select({ total: sql<number>`count(*)` }).from(qaCases).where(whereCase);

  const execCond = [];
  if (filters?.projectId) execCond.push(eq(qaCases.projectId, filters.projectId));
  if (filters?.from) execCond.push(gte(qaExecutions.executedAt, filters.from));
  if (filters?.to) execCond.push(lte(qaExecutions.executedAt, filters.to));
  const execWhere = execCond.length ? and(...execCond) : undefined;

  const resultRows = await db.select({ result: qaExecutions.result, count: sql<number>`count(*)` })
    .from(qaExecutions).leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id)).where(execWhere).groupBy(qaExecutions.result);
  const byResult = { APROVADO: 0, REPROVADO: 0, BLOQUEADO: 0, NAO_EXECUTADO: 0 };
  for (const r of resultRows) byResult[r.result as keyof typeof byResult] = Number(r.count ?? 0);
  const totalExecutions = Object.values(byResult).reduce((a, b) => a + b, 0);

  const bugCond = [...execCond, sql`${qaExecutions.demandId} is not null`];
  const [bugs] = await db.select({ count: sql<number>`count(*)` }).from(qaExecutions)
    .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id)).where(and(...bugCond));

  return {
    totalCases: Number(caseTotals?.total ?? 0),
    ...byResult,
    totalExecutions,
    approvalRate: totalExecutions ? Math.round((byResult.APROVADO / totalExecutions) * 100) : 0,
    bugsFromTests: Number(bugs?.count ?? 0),
  };
}
