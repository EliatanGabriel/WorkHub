import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { bugHistory, demands, projects, qaExecutions } from "@/lib/db/schema";
import { bugUpdateSchema, type BugUpdateValues } from "@/lib/validations/workhub2";

export async function listBugs(filters?: { severity?: string; status?: string; projectId?: string }) {
  const conditions = [eq(demands.type, "BUG")];
  if (filters?.severity) conditions.push(eq(demands.severity, filters.severity as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"));
  if (filters?.status) conditions.push(eq(demands.status, filters.status as "A_FAZER"));
  if (filters?.projectId) conditions.push(eq(demands.projectId, filters.projectId));
  const rows = await db.select({ demand: demands, project: projects })
    .from(demands).leftJoin(projects, eq(demands.projectId, projects.id))
    .where(and(...conditions)).orderBy(desc(demands.createdAt)).limit(200);
  const history = await db.select().from(bugHistory).orderBy(desc(bugHistory.createdAt)).limit(500);
  return rows.map((row) => ({ ...row, history: history.filter((h) => h.demandId === row.demand.id) }));
}

export async function getBug(id: string) {
  const [row] = await db.select().from(demands).where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!row) return null;
  const [history, origins] = await Promise.all([
    db.select().from(bugHistory).where(eq(bugHistory.demandId, id)).orderBy(desc(bugHistory.createdAt)),
    db.select({ id: qaExecutions.id, result: qaExecutions.result, executedAt: qaExecutions.executedAt }).from(qaExecutions).where(eq(qaExecutions.demandId, id)).limit(20),
  ]);
  return { demand: row, history, origins };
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
  const rows = await db.select({ status: demands.status, count: sql<number>`count(*)`, severity: demands.severity })
    .from(demands).where(eq(demands.type, "BUG")).groupBy(demands.status, demands.severity);
  return rows;
}
