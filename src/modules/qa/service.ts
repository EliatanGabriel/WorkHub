import { and, desc, eq, gte, lte, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  bugDetails,
  bugHistory,
  demandChecklists,
  demands,
  projectVersions,
  projects,
  qaCasePriorityValues,
  qaCases,
  qaExecutionResultValues,
  qaExecutions,
  qaPlans,
  qaRuns,
  qaSuites,
  type QaChecklistItem,
  type QaPlatform,
} from "@/lib/db/schema";
import { z } from "zod";
import { parseDateTimeInput } from "@/lib/dates";
import { qaApprovalRate } from "@/modules/reports/calculations";
import {
  qaCaseFormSchema,
  qaExecutionFormSchema,
  qaPlanFormSchema,
  qaRunFormSchema,
  qaSuiteFormSchema,
  type QaExecutionFormValues,
  type QaPlanFormValues,
  type QaRunFormValues,
  type QaSuiteFormValues,
} from "@/lib/validations/qa";

type QaCaseInput = z.input<typeof qaCaseFormSchema>;

function uid() { return crypto.randomUUID(); }

function normalizeChecklist(items: unknown): QaChecklistItem[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({ title: String(item.title ?? "").trim(), done: item.done === true }))
    .filter((item) => item.title.length > 0);
}

async function resolveDemandTraceability(
  demandId?: string | null,
  acceptanceCriteria?: string | null,
  checklist?: unknown,
) {
  const criteria = acceptanceCriteria?.trim() ? acceptanceCriteria : null;
  const items = normalizeChecklist(checklist);
  if (!demandId) return { acceptanceCriteria: criteria, checklist: items };
  const [demand] = await db.select({ acceptanceCriteria: demands.acceptanceCriteria }).from(demands)
    .where(eq(demands.id, demandId)).limit(1);
  const nextCriteria = criteria ?? demand?.acceptanceCriteria ?? null;
  if (items.length) return { acceptanceCriteria: nextCriteria, checklist: items };
  const copied = await db.select({ title: demandChecklists.title, done: demandChecklists.done })
    .from(demandChecklists).where(eq(demandChecklists.demandId, demandId)).orderBy(demandChecklists.position);
  return {
    acceptanceCriteria: nextCriteria,
    checklist: copied.map((row) => ({ title: row.title, done: row.done === true })),
  };
}

async function resolveTestedVersion(projectVersionId?: string | null, testedVersion?: string | null) {
  if (testedVersion?.trim()) return testedVersion;
  if (!projectVersionId) return null;
  const [version] = await db.select({ name: projectVersions.name }).from(projectVersions)
    .where(eq(projectVersions.id, projectVersionId)).limit(1);
  return version?.name ?? null;
}

export type QaCaseFilters = { projectId?: string; planId?: string; suiteId?: string; demandId?: string; priority?: string; category?: string };
export type QaExecutionFilters = QaCaseFilters & { caseId?: string; result?: string; from?: Date; to?: Date; limit?: number };
export type QaDashboardFilters = Omit<QaExecutionFilters, "limit">;
export type QaRunFilters = { projectId?: string; planId?: string; suiteId?: string; status?: string };

export async function listProjectsVersions(projectId: string) {
  return db.select().from(projectVersions).where(eq(projectVersions.projectId, projectId)).orderBy(desc(projectVersions.createdAt));
}
export const listQaProjectVersions = listProjectsVersions;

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
  const suites = await listQaSuites({ planId: id });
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

export async function deleteQaPlan(id: string) {
  const { deleteAttachmentsForEntities } = await import("@/modules/attachments/service");
  const planCases = await db.select({ id: qaCases.id }).from(qaCases).where(eq(qaCases.planId, id));
  const planExecutions = await db.select({ id: qaExecutions.id }).from(qaExecutions).where(eq(qaExecutions.planId, id));
  await deleteAttachmentsForEntities([
    { entityType: "qa_plan", entityId: id },
    ...planCases.map((c) => ({ entityType: "qa_case" as const, entityId: c.id })),
    ...planExecutions.map((e) => ({ entityType: "test_result" as const, entityId: e.id })),
  ]);
  await db.delete(qaPlans).where(eq(qaPlans.id, id));
}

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

export async function deleteQaSuite(id: string) {
  const { deleteAttachmentsForEntities } = await import("@/modules/attachments/service");
  const suiteCases = await db.select({ id: qaCases.id }).from(qaCases).where(eq(qaCases.suiteId, id));
  const suiteExecutions = await db.select({ id: qaExecutions.id }).from(qaExecutions).where(eq(qaExecutions.suiteId, id));
  await deleteAttachmentsForEntities([
    ...suiteCases.map((c) => ({ entityType: "qa_case" as const, entityId: c.id })),
    ...suiteExecutions.map((e) => ({ entityType: "test_result" as const, entityId: e.id })),
  ]);
  await db.delete(qaSuites).where(eq(qaSuites.id, id));
}

export async function listQaSuites(filters?: { planId?: string }) {
  const cond = [];
  if (filters?.planId) cond.push(eq(qaSuites.planId, filters.planId));
  return db.select().from(qaSuites)
    .where(cond.length ? and(...cond) : undefined).orderBy(qaSuites.sortOrder, qaSuites.createdAt);
}

export async function listQaCaseCategories(filters?: QaCaseFilters) {
  const cond = caseConditions(filters);
  const rows = await db.selectDistinct({ category: qaCases.category }).from(qaCases)
    .where(cond.length ? and(...cond) : undefined);
  return rows
    .map((row) => row.category)
    .filter((category): category is string => !!category && category.trim().length > 0)
    .sort((a, b) => a.localeCompare(b));
}

export async function listQaDemandOptions() {
  const rows = await db.select({
    id: demands.id, title: demands.title, projectId: demands.projectId,
    acceptanceCriteria: demands.acceptanceCriteria,
  }).from(demands).orderBy(desc(demands.updatedAt));
  const items = await db.select({
    demandId: demandChecklists.demandId, title: demandChecklists.title, done: demandChecklists.done,
  }).from(demandChecklists).orderBy(demandChecklists.position);
  const byDemand = new Map<string, QaChecklistItem[]>();
  for (const item of items) {
    const list = byDemand.get(item.demandId) ?? [];
    list.push({ title: item.title, done: item.done === true });
    byDemand.set(item.demandId, list);
  }
  return rows.map((row) => ({ ...row, checklist: byDemand.get(row.id) ?? [] }));
}

async function nextCaseCode(projectId: string) {
  const [proj] = await db.select({ identifier: projects.identifier }).from(projects).where(eq(projects.id, projectId)).limit(1);
  const prefix = (proj?.identifier ?? "QA").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "QA";
  const [row] = await db.select({ count: sql<number>`count(*)` }).from(qaCases).where(eq(qaCases.projectId, projectId));
  const n = Number(row?.count ?? 0) + 1;
  return `${prefix}-TC-${String(n).padStart(3, "0")}`;
}

function caseConditions(filters?: QaCaseFilters) {
  const cond = [];
  if (filters?.projectId) cond.push(eq(qaCases.projectId, filters.projectId));
  if (filters?.planId) cond.push(eq(qaCases.planId, filters.planId));
  if (filters?.suiteId) cond.push(eq(qaCases.suiteId, filters.suiteId));
  if (filters?.demandId) cond.push(eq(qaCases.demandId, filters.demandId));
  if (filters?.priority && qaCasePriorityValues.includes(filters.priority as (typeof qaCasePriorityValues)[number])) {
    cond.push(eq(qaCases.priority, filters.priority as (typeof qaCasePriorityValues)[number]));
  }
  if (filters?.category) cond.push(eq(qaCases.category, filters.category));
  return cond;
}

export async function listQaCases(filters?: QaCaseFilters) {
  const cond = caseConditions(filters);
  return db.select({ case: qaCases, plan: qaPlans, suite: qaSuites, project: projects }).from(qaCases)
    .leftJoin(qaPlans, eq(qaCases.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaCases.suiteId, qaSuites.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(desc(qaCases.updatedAt));
}

export async function getQaCaseById(id: string) {
  const [row] = await db.select({ case: qaCases, plan: qaPlans, suite: qaSuites, project: projects, demand: demands }).from(qaCases)
    .leftJoin(qaPlans, eq(qaCases.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaCases.suiteId, qaSuites.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .leftJoin(demands, eq(qaCases.demandId, demands.id))
    .where(eq(qaCases.id, id)).limit(1);
  if (!row) return null;
  const executions = await db.select({ execution: qaExecutions, demand: demands, version: projectVersions }).from(qaExecutions)
    .leftJoin(demands, eq(qaExecutions.demandId, demands.id))
    .leftJoin(projectVersions, eq(qaExecutions.projectVersionId, projectVersions.id))
    .where(eq(qaExecutions.caseId, id)).orderBy(desc(qaExecutions.executedAt), desc(qaExecutions.createdAt));
  return { ...row, executions };
}

export async function createQaCase(input: QaCaseInput) {
  const data = qaCaseFormSchema.parse(input);
  const id = uid(); const now = new Date();
  let code = await nextCaseCode(data.projectId);
  const trace = await resolveDemandTraceability(data.demandId, data.acceptanceCriteria, data.checklist);
  // Código derivado de contagem pode colidir em criações concorrentes: tenta de novo com novo código.
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = attempt === 0 ? code : `${code}-${Math.floor(Math.random() * 900 + 100)}`;
    if (attempt > 0) code = await nextCaseCode(data.projectId);
    try {
      await db.insert(qaCases).values({
        id, code: candidate, title: data.title, description: data.description || null,
        projectId: data.projectId, planId: data.planId, suiteId: data.suiteId || null,
        demandId: data.demandId || null, preconditions: data.preconditions || null,
        steps: data.steps, expectedResult: data.expectedResult || null,
        acceptanceCriteria: trace.acceptanceCriteria, checklist: trace.checklist,
        priority: data.priority, category: data.category || null, status: data.status,
        createdAt: now, updatedAt: now,
      });
      return id;
    } catch (err) {
      lastError = err;
      const cause = err instanceof Error && "cause" in err ? (err as { cause?: unknown }).cause : null;
      const message = [
        err instanceof Error ? err.message : String(err),
        cause instanceof Error ? cause.message : String(cause ?? ""),
        String((err as { code?: unknown })?.code ?? ""),
        String((cause as { code?: unknown })?.code ?? ""),
      ].join(" ");
      if (!/unique|constraint/i.test(message)) throw err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Não foi possível gerar um código único para o caso");
}

export async function updateQaCase(id: string, input: QaCaseInput) {
  const data = qaCaseFormSchema.parse(input);
  const trace = await resolveDemandTraceability(data.demandId, data.acceptanceCriteria, data.checklist);
  await db.update(qaCases).set({
    title: data.title, description: data.description || null, projectId: data.projectId,
    planId: data.planId, suiteId: data.suiteId || null, demandId: data.demandId || null,
    preconditions: data.preconditions || null, steps: data.steps,
    expectedResult: data.expectedResult || null,
    acceptanceCriteria: trace.acceptanceCriteria, checklist: trace.checklist,
    priority: data.priority, category: data.category || null, status: data.status,
    updatedAt: new Date(),
  }).where(eq(qaCases.id, id));
}

export async function createQaExecution(input: QaExecutionFormValues) {
  const data = qaExecutionFormSchema.parse(input);
  const [c] = await db.select().from(qaCases).where(eq(qaCases.id, data.caseId)).limit(1);
  if (!c) throw new Error("Caso não encontrado");
  const id = uid(); const now = new Date();
  const projectVersionId = data.projectVersionId || null;
  const testedVersion = await resolveTestedVersion(projectVersionId, data.testedVersion);
  await db.insert(qaExecutions).values({
    id, caseId: c.id, planId: c.planId, suiteId: c.suiteId, runId: null,
    projectVersionId, executedAt: parseDateTimeInput(data.executedAt) ?? now,
    testedVersion, gitBranch: data.gitBranch || null, environment: data.environment || null,
    platform: data.platform, observations: data.observations || null, result: data.result,
    checklistResult: normalizeChecklist(data.checklistResult), isRetest: data.isRetest,
    demandId: data.demandId || c.demandId || null, createdAt: now,
  });
  return id;
}

export async function getQaExecutionById(id: string) {
  const [row] = await db.select({
    execution: qaExecutions, case: qaCases, plan: qaPlans, suite: qaSuites,
    project: projects, demand: demands, version: projectVersions, run: qaRuns,
  }).from(qaExecutions)
    .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
    .leftJoin(qaPlans, eq(qaExecutions.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaExecutions.suiteId, qaSuites.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .leftJoin(demands, eq(qaExecutions.demandId, demands.id))
    .leftJoin(projectVersions, eq(qaExecutions.projectVersionId, projectVersions.id))
    .leftJoin(qaRuns, eq(qaExecutions.runId, qaRuns.id))
    .where(eq(qaExecutions.id, id)).limit(1);
  return row ?? null;
}

export async function listQaExecutions(filters?: QaExecutionFilters) {
  const cond = caseConditions(filters);
  if (filters?.caseId) cond.push(eq(qaExecutions.caseId, filters.caseId));
  if (filters?.result && qaExecutionResultValues.includes(filters.result as (typeof qaExecutionResultValues)[number])) {
    cond.push(eq(qaExecutions.result, filters.result as (typeof qaExecutionResultValues)[number]));
  }
  if (filters?.from) cond.push(gte(qaExecutions.executedAt, filters.from));
  if (filters?.to) cond.push(lte(qaExecutions.executedAt, filters.to));
  const query = db.select({ execution: qaExecutions, case: qaCases, plan: qaPlans, suite: qaSuites, project: projects, demand: demands, version: projectVersions }).from(qaExecutions)
    .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
    .leftJoin(qaPlans, eq(qaExecutions.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaExecutions.suiteId, qaSuites.id))
    .leftJoin(projects, eq(qaCases.projectId, projects.id))
    .leftJoin(demands, eq(qaExecutions.demandId, demands.id))
    .leftJoin(projectVersions, eq(qaExecutions.projectVersionId, projectVersions.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(desc(qaExecutions.executedAt), desc(qaExecutions.createdAt));
  return filters?.limit ? query.limit(filters.limit) : query;
}

export type QaExecutionListItem = Awaited<ReturnType<typeof listQaExecutions>>[number];

export type QaPlanSummary = {
  id: string;
  name: string;
  status: typeof qaPlans.$inferSelect.status;
  projectId: string;
  projectName: string | null;
  caseCount: number;
  executedCases: number;
  progress: number;
  updatedAt: Date;
};

/** Planos com contagem de casos e cobertura de execução, em uma única rodada de consultas. */
export async function listQaPlanSummaries(): Promise<QaPlanSummary[]> {
  const [plans, caseCounts, executedCounts, lastExecutions] = await Promise.all([
    db.select({ plan: qaPlans, project: projects }).from(qaPlans)
      .leftJoin(projects, eq(qaPlans.projectId, projects.id))
      .orderBy(desc(qaPlans.updatedAt)),
    db.select({ planId: qaCases.planId, count: sql<number>`count(*)` }).from(qaCases)
      .groupBy(qaCases.planId),
    db.select({ planId: qaExecutions.planId, count: sql<number>`count(distinct ${qaExecutions.caseId})` }).from(qaExecutions)
      .where(ne(qaExecutions.result, "NAO_EXECUTADO"))
      .groupBy(qaExecutions.planId),
    db.select({ planId: qaExecutions.planId, last: sql<number | null>`max(${qaExecutions.executedAt})` }).from(qaExecutions)
      .groupBy(qaExecutions.planId),
  ]);

  const caseMap = new Map(caseCounts.map((row) => [row.planId, Number(row.count ?? 0)]));
  const executedMap = new Map(executedCounts.map((row) => [row.planId, Number(row.count ?? 0)]));
  const lastMap = new Map(lastExecutions.map((row) => [row.planId, row.last ? Number(row.last) : null]));

  return plans
    .map(({ plan, project }) => {
      const caseCount = caseMap.get(plan.id) ?? 0;
      const executedCases = Math.min(executedMap.get(plan.id) ?? 0, caseCount);
      const lastExecution = lastMap.get(plan.id);
      const lastExecutionAt = lastExecution ? new Date(lastExecution) : null;
      const updatedAt = lastExecutionAt && lastExecutionAt > plan.updatedAt ? lastExecutionAt : plan.updatedAt;
      return {
        id: plan.id,
        name: plan.name,
        status: plan.status,
        projectId: plan.projectId,
        projectName: project?.name ?? null,
        caseCount,
        executedCases,
        progress: caseCount ? Math.min(100, Math.round((executedCases / caseCount) * 100)) : 0,
        updatedAt,
      };
    })
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

export async function createQaRun(input: QaRunFormValues) {
  const data = qaRunFormSchema.parse(input);
  const [plan] = await db.select({ id: qaPlans.id, projectId: qaPlans.projectId }).from(qaPlans)
    .where(eq(qaPlans.id, data.planId)).limit(1);
  if (!plan) throw new Error("Plano não encontrado");
  if (data.suiteId) {
    const [suite] = await db.select({ id: qaSuites.id }).from(qaSuites)
      .where(and(eq(qaSuites.id, data.suiteId), eq(qaSuites.planId, data.planId))).limit(1);
    if (!suite) throw new Error("Suíte não encontrada neste plano");
  }
  const id = uid(); const now = new Date();
  const testedVersion = await resolveTestedVersion(data.projectVersionId, data.testedVersion);
  await db.insert(qaRuns).values({
    id, projectId: plan.projectId, planId: data.planId, suiteId: data.suiteId || null,
    projectVersionId: data.projectVersionId || null,
    name: data.name?.trim() || `Execução em lote — ${now.toLocaleString("pt-BR")}`,
    status: "EM_ANDAMENTO", environment: data.environment || null,
    platform: data.platform as QaPlatform, testedVersion, gitBranch: data.gitBranch || null,
    totalCases: 0, executedCases: 0, startedAt: now, finishedAt: null,
    createdAt: now, updatedAt: now,
  });
  return id;
}

export async function createQaExecutionBatch(input: QaRunFormValues) {
  const data = qaRunFormSchema.parse(input);
  const runId = await createQaRun(data);
  const rows = await listQaCases({ planId: data.planId, suiteId: data.suiteId || undefined });
  const active = rows.filter((row) => row.case.status !== "ARQUIVADO");
  const now = new Date();
  const testedVersion = await resolveTestedVersion(data.projectVersionId, data.testedVersion);
  if (active.length) {
    await db.insert(qaExecutions).values(active.map(({ case: c }) => ({
      id: uid(), caseId: c.id, planId: c.planId, suiteId: c.suiteId, runId,
      projectVersionId: data.projectVersionId || null,
      executedAt: now, testedVersion, gitBranch: data.gitBranch || null,
      environment: data.environment || null, platform: data.platform as QaPlatform,
      observations: null, result: "NAO_EXECUTADO" as const,
      checklistResult: normalizeChecklist(c.checklist).map((item) => ({ title: item.title, done: false })),
      isRetest: false, demandId: c.demandId || null, createdAt: now,
    })));
  }
  // Progresso real: o lote nasce EM_ANDAMENTO com 0 executados; a conclusão
  // acontece em updateQaExecutionResult quando todos os casos forem executados.
  await db.update(qaRuns).set({
    status: "EM_ANDAMENTO", totalCases: active.length, executedCases: 0,
    finishedAt: null, updatedAt: new Date(),
  }).where(eq(qaRuns.id, runId));
  return { runId, totalCases: active.length, executedCases: 0 };
}

export async function listQaRuns(filters?: QaRunFilters) {
  const cond = [];
  if (filters?.projectId) cond.push(eq(qaRuns.projectId, filters.projectId));
  if (filters?.planId) cond.push(eq(qaRuns.planId, filters.planId));
  if (filters?.suiteId) cond.push(eq(qaRuns.suiteId, filters.suiteId));
  if (filters?.status) cond.push(eq(qaRuns.status, filters.status as "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA"));
  return db.select({ run: qaRuns, plan: qaPlans, suite: qaSuites, version: projectVersions, project: projects }).from(qaRuns)
    .leftJoin(qaPlans, eq(qaRuns.planId, qaPlans.id))
    .leftJoin(qaSuites, eq(qaRuns.suiteId, qaSuites.id))
    .leftJoin(projectVersions, eq(qaRuns.projectVersionId, projectVersions.id))
    .leftJoin(projects, eq(qaRuns.projectId, projects.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(desc(qaRuns.startedAt), desc(qaRuns.createdAt));
}

export async function getQaRunById(id: string) {
  const [row] = await db.select().from(qaRuns).where(eq(qaRuns.id, id)).limit(1);
  return row ?? null;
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
  const checklist = normalizeChecklist(qaCase.checklist);
  const stepsText = Array.isArray(qaCase.steps)
    ? qaCase.steps.map((s: { order?: number; action?: string; expected?: string }, i: number) => `${i + 1}. ${s.action ?? ""}${s.expected ? ` (esperado: ${s.expected})` : ""}`).join("\n")
    : null;
  const severity = input.priority === "CRITICA" || input.priority === "ALTA" ? "HIGH" : input.priority === "BAIXA" ? "LOW" : "MEDIUM";
  await db.transaction(async (tx) => {
    await tx.insert(demands).values({
      id: demandId,
      title: input.title,
      description: input.description || null,
      type: "BUG",
      projectId: qaCase.projectId,
      priority: input.priority,
      severity: severity as "MEDIUM",
      status: "A_FAZER", // shadow legado de ABERTO (mesmo mapeamento de createBug)
      acceptanceCriteria: qaCase.acceptanceCriteria || null,
      technicalNotes: `Origem QA: case ${qaCase.code}, execution ${executionId}`,
      createdById: null,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(bugDetails).values({
      demandId,
      status: "ABERTO",
      stepsToReproduce: stepsText || null,
      expectedResult: qaCase.expectedResult || null,
      actualResult: row.execution.observations || null,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(bugHistory).values({
      id: uid(), demandId, action: "CREATED", fromStatus: null, toStatus: "ABERTO", createdAt: now,
    });
    if (checklist.length) {
      await tx.insert(demandChecklists).values(checklist.map((item, position) => ({
        id: uid(), demandId, title: item.title, done: item.done, position,
        createdAt: now, updatedAt: now,
      })));
    }
    await tx.update(qaExecutions).set({ demandId }).where(eq(qaExecutions.id, executionId));
  });
  return { demandId, duplicate: false };
}

/** Registra o resultado de uma execução (inclusive placeholders de lote) e recalcula o progresso do run. */
export async function updateQaExecutionResult(executionId: string, input: { result: string; observations?: string }) {
  const validResults = ["APROVADO", "REPROVADO", "BLOQUEADO", "NAO_EXECUTADO"] as const;
  if (!(validResults as readonly string[]).includes(input.result)) throw new Error("Resultado inválido");
  const [execution] = await db.select().from(qaExecutions).where(eq(qaExecutions.id, executionId)).limit(1);
  if (!execution) throw new Error("Execução não encontrada");
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.update(qaExecutions).set({
      result: input.result as "APROVADO",
      observations: input.observations?.trim() ? input.observations.trim() : execution.observations,
      executedAt: execution.result === "NAO_EXECUTADO" && input.result !== "NAO_EXECUTADO" ? now : execution.executedAt,
    }).where(eq(qaExecutions.id, executionId));
    if (execution.runId) {
      const rows = await tx.select({ result: qaExecutions.result }).from(qaExecutions).where(eq(qaExecutions.runId, execution.runId));
      const executed = rows.filter((r) => r.result !== "NAO_EXECUTADO").length;
      const total = rows.length;
      const finished = total > 0 && executed >= total;
      await tx.update(qaRuns).set({
        executedCases: executed,
        totalCases: total,
        status: finished ? "CONCLUIDA" : "EM_ANDAMENTO",
        finishedAt: finished ? now : null,
        updatedAt: now,
      }).where(eq(qaRuns.id, execution.runId));
    }
  });
  return { executionId, runId: execution.runId };
}

export async function getQaDashboard(filters?: QaDashboardFilters) {
  const cond = caseConditions(filters);
  const whereCase = cond.length ? and(...cond) : undefined;
  const [caseTotals] = await db.select({ total: sql<number>`count(*)` }).from(qaCases).where(whereCase);

  const execCond = [...cond];
  if (filters?.result && qaExecutionResultValues.includes(filters.result as (typeof qaExecutionResultValues)[number])) {
    execCond.push(eq(qaExecutions.result, filters.result as (typeof qaExecutionResultValues)[number]));
  }
  if (filters?.from) execCond.push(gte(qaExecutions.executedAt, filters.from));
  if (filters?.to) execCond.push(lte(qaExecutions.executedAt, filters.to));
  const execWhere = execCond.length ? and(...execCond) : undefined;

  const resultRows = await db.select({ result: qaExecutions.result, count: sql<number>`count(*)` })
    .from(qaExecutions).leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id)).where(execWhere).groupBy(qaExecutions.result);
  const byResult = { APROVADO: 0, REPROVADO: 0, BLOQUEADO: 0, NAO_EXECUTADO: 0 };
  for (const r of resultRows) byResult[r.result as keyof typeof byResult] = Number(r.count ?? 0);
  const totalExecutions = Object.values(byResult).reduce((a, b) => a + b, 0);
  const executed = totalExecutions - byResult.NAO_EXECUTADO;

  const bugCond = [...execCond, sql`${qaExecutions.demandId} is not null`];
  const [bugs] = await db.select({ count: sql<number>`count(*)` }).from(qaExecutions)
    .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id)).where(and(...bugCond));

  return {
    totalCases: Number(caseTotals?.total ?? 0),
    ...byResult,
    totalExecutions,
    executedCases: executed,
    approvalRate: qaApprovalRate(byResult.APROVADO, byResult.REPROVADO, byResult.BLOQUEADO),
    bugsFromTests: Number(bugs?.count ?? 0),
  };
}

export type QaDashboardData = Awaited<ReturnType<typeof getQaDashboard>>;
