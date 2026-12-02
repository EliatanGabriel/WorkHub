import { and, asc, desc, eq, gte, like, lte, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { bugHistory, demands, projects, qaCases, qaExecutions, qaPlans } from "@/lib/db/schema";
import { bugUpdateSchema, type BugUpdateValues } from "@/lib/validations/workhub2";

export type BugSort = "updated_desc" | "updated_asc" | "created_desc" | "created_asc" | "severity" | "reopened" | "status";

const SEVERITY_RANK = sql<number>`case ${demands.severity} when 'CRITICAL' then 0 when 'HIGH' then 1 when 'MEDIUM' then 2 when 'LOW' then 3 else 4 end`;

export async function listBugs(filters?: { severity?: string; status?: string; projectId?: string; versionId?: string; q?: string; from?: Date; to?: Date; sort?: BugSort; openOnly?: boolean }) {
  const conditions = [eq(demands.type, "BUG")];
  if (filters?.severity) conditions.push(eq(demands.severity, filters.severity as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"));
  if (filters?.status) conditions.push(eq(demands.status, filters.status as "A_FAZER"));
  if (filters?.openOnly) conditions.push(notInArray(demands.status, ["CONCLUIDA", "CANCELADA"]));
  if (filters?.projectId) conditions.push(eq(demands.projectId, filters.projectId));
  if (filters?.versionId) conditions.push(eq(demands.versionId, filters.versionId));
  if (filters?.q) conditions.push(or(like(demands.title, `%${filters.q}%`), like(demands.description, `%${filters.q}%`), like(demands.acceptanceCriteria, `%${filters.q}%`), like(demands.technicalNotes, `%${filters.q}%`))!);
  if (filters?.from) conditions.push(gte(demands.updatedAt, filters.from));
  if (filters?.to) conditions.push(lte(demands.updatedAt, filters.to));
  const sort = filters?.sort ?? "created_desc";
  const orderBy = sort === "updated_desc" ? desc(demands.updatedAt)
    : sort === "updated_asc" ? asc(demands.updatedAt)
    : sort === "created_desc" ? desc(demands.createdAt)
    : sort === "created_asc" ? asc(demands.createdAt)
    : sort === "severity" ? asc(SEVERITY_RANK)
    : sort === "reopened" ? desc(demands.reopenedCount)
    : sort === "status" ? asc(demands.status)
    : desc(demands.createdAt);
  const rows = await db.select({ demand: demands, project: projects })
    .from(demands).leftJoin(projects, eq(demands.projectId, projects.id))
    .where(and(...conditions)).orderBy(orderBy).limit(200);
  const history = await db.select().from(bugHistory).orderBy(desc(bugHistory.createdAt)).limit(500);
  return rows.map((row) => ({ ...row, history: history.filter((h) => h.demandId === row.demand.id) }));
}

export async function getBug(id: string) {
  const [row] = await db.select({ demand: demands, project: projects }).from(demands).leftJoin(projects, eq(demands.projectId, projects.id)).where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!row) return null;
  const [history, origins] = await Promise.all([
    db.select().from(bugHistory).where(eq(bugHistory.demandId, id)).orderBy(desc(bugHistory.createdAt)),
    db.select({
      id: qaExecutions.id, result: qaExecutions.result, executedAt: qaExecutions.executedAt,
      observations: qaExecutions.observations, testedVersion: qaExecutions.testedVersion, isRetest: qaExecutions.isRetest,
      planId: qaExecutions.planId, caseId: qaExecutions.caseId, suiteId: qaExecutions.suiteId, runId: qaExecutions.runId, projectVersionId: qaExecutions.projectVersionId,
      planName: qaPlans.name, caseName: qaCases.title,
    }).from(qaExecutions)
      .leftJoin(qaPlans, eq(qaExecutions.planId, qaPlans.id))
      .leftJoin(qaCases, eq(qaExecutions.caseId, qaCases.id))
      .where(eq(qaExecutions.demandId, id)).orderBy(desc(qaExecutions.executedAt)).limit(20),
  ]);
  return { demand: row.demand, project: row.project, history, origins };
}

export async function updateBug(id: string, input: BugUpdateValues) {
  const data = bugUpdateSchema.parse(input);
  const [current] = await db.select().from(demands).where(eq(demands.id, id)).limit(1);
  if (!current) throw new Error("Bug não encontrado");
  await db.update(demands).set({
    severity: data.severity, status: data.status, versionId: data.versionId || null,
    resolutionNotes: data.resolutionNotes || null,
    resolvedAt: data.status === "CONCLUIDA" ? new Date() : null,
    reopenedCount: current.status === "CONCLUIDA" && data.status !== "CONCLUIDA" ? sql`${demands.reopenedCount} + 1` : current.reopenedCount,
    completedAt: data.status === "CONCLUIDA" ? new Date() : null,
    updatedAt: new Date(),
  }).where(eq(demands.id, id));
  await db.insert(bugHistory).values({
    id: crypto.randomUUID(), demandId: id, action: current.status === "CONCLUIDA" && data.status !== "CONCLUIDA" ? "REOPENED" : "UPDATED",
    fromStatus: current.status, toStatus: data.status, note: data.resolutionNotes || null, createdAt: new Date(),
  });
}

export async function getBugSummary() {
  const rows = await db.select({ status: demands.status, count: sql<number>`count(*)`, severity: demands.severity, reopened: sql<number>`coalesce(sum(${demands.reopenedCount}), 0)` })
    .from(demands).where(eq(demands.type, "BUG")).groupBy(demands.status, demands.severity);
  return rows;
}
