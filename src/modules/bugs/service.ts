import { and, asc, desc, eq, gte, like, lte, notInArray, or, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { attachments, bugComments, bugDetails, bugHistory, demands, projects, qaCases, qaExecutions, qaPlans, users } from "@/lib/db/schema";
import { bugUpdateSchema, type BugUpdateValues } from "@/lib/validations/workhub2";
import { kanbanStatus, BUG_PRIORITY_RANK, BUG_STATUSES, type BugStatus } from "@/lib/bugs";
import { toDateKey } from "@/lib/dates";

export type BugSort = "updated_desc" | "updated_asc" | "created_desc" | "created_asc" | "severity" | "priority" | "reopened" | "status";

/* ============================ Bug status (stored in bug_details, shadow in demands) ============================ */

const BUG_STATUS_VALUES: string[] = [...BUG_STATUSES];
const SEVERITY_RANK = sql<number>`case ${demands.severity} when 'CRITICAL' then 0 when 'HIGH' then 1 when 'MEDIUM' then 2 when 'LOW' then 3 else 4 end`;
const PRIORITY_RANK = sql<number>`case ${demands.priority} when 'URGENTE' then 0 when 'CRITICA' then 0 when 'ALTA' then 1 when 'MEDIA' then 2 when 'BAIXA' then 3 else 4 end`;

/** Shared `demands` statuses considered closed for scheduling; bug source-of-truth = `bug_details`. */
const CLOSED_SHARED_STATUSES = ["CONCLUIDA", "CANCELADA", "FECHADO"];
const RESOLVED_BUG_STATUSES = ["CORRIGIDO", "FECHADO"];

/** Map required bug status -> legacy shared `demands.status` shadow. */
const LEGACY_SHADOW: Record<BugStatus, "BACKLOG" | "A_FAZER" | "EM_ANDAMENTO" | "EM_REVISAO" | "CONCLUIDA" | "CANCELADA"> = {
  ABERTO: "A_FAZER",
  EM_ANALISE: "A_FAZER",
  EM_DESENVOLVIMENTO: "EM_ANDAMENTO",
  CORRIGIDO: "CONCLUIDA",
  AGUARDANDO_RETESTE: "EM_REVISAO",
  REPROVADO: "EM_REVISAO",
  FECHADO: "CONCLUIDA",
};

function normBugStatus(v?: string | null): BugStatus { return BUG_STATUS_VALUES.includes(v ?? "") ? (v as BugStatus) : "ABERTO"; }
function legacyShadow(status: BugStatus) { return LEGACY_SHADOW[status]; }

/** Effective bug status: `bug_details.status`, fall back to legacy mapping. */
export function effectiveBugStatus(demandStatus: string, detailsStatus?: string | null): string {
  if (detailsStatus) return detailsStatus;
  return kanbanStatus(demandStatus);
}

export function isBugClosedStatus(status: string) { return status === "FECHADO"; }

function isBugResolvedStatus(status: string) { return RESOLVED_BUG_STATUSES.includes(status); }

/* ============================ List / Get ============================ */

export type BugFilters = {
  severity?: string;
  status?: string;
  projectId?: string;
  assigneeId?: string;
  priority?: string;
  versionId?: string;
  q?: string;
  from?: Date;
  to?: Date;
  sort?: BugSort;
  openOnly?: boolean;
  overdue?: boolean;
  includeHistory?: boolean;
};

function baseConditions(filters?: BugFilters) {
  const conditions = [eq(demands.type, "BUG")];
  if (filters?.severity) conditions.push(eq(demands.severity, filters.severity as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"));
  if (filters?.openOnly) {
    // open in bug-details terms; shared shadow checked after map; avoid excluding legacy incorrectly
    conditions.push(notInArray(demands.status, CLOSED_SHARED_STATUSES as ("CONCLUIDA" | "CANCELADA" | "BACKLOG" | "A_FAZER" | "EM_ANDAMENTO" | "EM_REVISAO")[]));
  }
  if (filters?.overdue) { conditions.push(lte(demands.dueDate, new Date())); }
  if (filters?.projectId) conditions.push(eq(demands.projectId, filters.projectId));
  if (filters?.assigneeId) conditions.push(eq(demands.assigneeId, filters.assigneeId));
  if (filters?.priority) conditions.push(eq(demands.priority, filters.priority as "BAIXA" | "MEDIA" | "ALTA" | "CRITICA" | "URGENTE"));
  if (filters?.versionId) conditions.push(eq(demands.versionId, filters.versionId));
  if (filters?.q) conditions.push(or(like(demands.title, `%${filters.q}%`), like(demands.description, `%${filters.q}%`), like(demands.acceptanceCriteria, `%${filters.q}%`), like(demands.technicalNotes, `%${filters.q}%`))!);
  if (filters?.from) conditions.push(gte(demands.updatedAt, filters.from));
  if (filters?.to) conditions.push(lte(demands.updatedAt, filters.to));
  return conditions;
}

function orderFor(sort?: BugSort) {
  const s = sort ?? "created_desc";
  return s === "updated_desc" ? desc(demands.updatedAt)
    : s === "updated_asc" ? asc(demands.updatedAt)
    : s === "created_desc" ? desc(demands.createdAt)
    : s === "created_asc" ? asc(demands.createdAt)
    : s === "severity" ? asc(SEVERITY_RANK)
    : s === "priority" ? asc(PRIORITY_RANK)
    : s === "reopened" ? desc(demands.reopenedCount)
    : s === "status" ? asc(demands.status)
    : desc(demands.createdAt);
}

export async function listBugs(filters?: BugFilters) {
  const conditions = baseConditions(filters);
  const rows = await db.select({ demand: demands, project: projects, assignee: users, details: bugDetails })
    .from(demands)
    .leftJoin(projects, eq(demands.projectId, projects.id))
    .leftJoin(users, eq(demands.assigneeId, users.id))
    .leftJoin(bugDetails, eq(bugDetails.demandId, demands.id))
    .where(and(...conditions)).orderBy(orderFor(filters?.sort)).limit(500);
  const history = filters?.includeHistory
    ? await db.select().from(bugHistory).orderBy(desc(bugHistory.createdAt)).limit(2000)
    : [];
  let mapped = rows.map((row) => {
    const bugStatus = effectiveBugStatus(row.demand.status, row.details?.status);
    return { ...row, bugStatus, details: row.details, history: history.filter((h) => h.demandId === row.demand.id) };
  });
  if (filters?.status) mapped = mapped.filter((m) => m.bugStatus === filters.status || m.demand.status === filters.status);
  if (filters?.openOnly) mapped = mapped.filter((m) => m.bugStatus !== "FECHADO");
  if (filters?.overdue) mapped = mapped.filter((m) => m.bugStatus !== "FECHADO" && m.demand.dueDate && m.demand.dueDate < new Date());
  return mapped;
}

export async function getBug(id: string) {
  const [row] = await db.select({ demand: demands, project: projects, assignee: users, details: bugDetails })
    .from(demands)
    .leftJoin(projects, eq(demands.projectId, projects.id))
    .leftJoin(users, eq(demands.assigneeId, users.id))
    .leftJoin(bugDetails, eq(bugDetails.demandId, demands.id))
    .where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!row) return null;
  const [history, origins, comments, evidence] = await Promise.all([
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
    db.select().from(bugComments).where(eq(bugComments.bugId, id)).orderBy(asc(bugComments.createdAt)),
    db.select().from(attachments).where(and(eq(attachments.entityType, "demand"), eq(attachments.entityId, id))).orderBy(desc(attachments.createdAt)),
  ]);
  return {
    demand: row.demand,
    project: row.project,
    assignee: row.assignee,
    details: row.details,
    bugStatus: effectiveBugStatus(row.demand.status, row.details?.status),
    history,
    origins,
    comments,
    evidence,
  };
}

export async function getBugSummary() {
  const rows = await db.select({ status: demands.status, count: sql<number>`count(*)`, severity: demands.severity, reopened: sql<number>`coalesce(sum(${demands.reopenedCount}), 0)` })
    .from(demands).where(eq(demands.type, "BUG")).groupBy(demands.status, demands.severity);
  return rows;
}

/* ============================ Legacy `updateBug` (extended) ============================ */

export async function updateBug(id: string, input: BugUpdateValues) {
  const data = bugUpdateSchema.parse(input);
  const [current] = await db.select().from(demands).where(eq(demands.id, id)).limit(1);
  if (!current) throw new Error("Bug não encontrado");
  const [currentDetails] = await db.select().from(bugDetails).where(eq(bugDetails.demandId, id)).limit(1);
  const currentStatus = effectiveBugStatus(current.status, currentDetails?.status);
  const nextStatus = normBugStatus(kanbanStatus(data.status));
  const now = new Date();
  const resolved = isBugResolvedStatus(nextStatus);
  const wasResolved = isBugResolvedStatus(currentStatus);

  await db.transaction(async (tx) => {
    await tx.update(demands).set({
      severity: data.severity, status: legacyShadow(nextStatus as BugStatus), versionId: data.versionId || null,
      resolutionNotes: data.resolutionNotes || null,
      resolvedAt: resolved ? now : null,
      reopenedCount: wasResolved && !resolved ? sql`${demands.reopenedCount} + 1` : current.reopenedCount,
      completedAt: resolved ? now : null,
      updatedAt: now,
    }).where(eq(demands.id, id));
    if (currentDetails) await tx.update(bugDetails).set({ status: nextStatus, updatedAt: now }).where(eq(bugDetails.demandId, id));
    else await tx.insert(bugDetails).values({ demandId: id, status: nextStatus, createdAt: now, updatedAt: now });
    await tx.insert(bugHistory).values({ id: crypto.randomUUID(), demandId: id, action: wasResolved && !resolved ? "REOPENED" : "UPDATED", fromStatus: currentStatus, toStatus: nextStatus, note: data.resolutionNotes || null, createdAt: now });
  });
}

/* ============================ Full Bug Management ============================ */

export type BugCreateInput = {
  title: string;
  description?: string;
  projectId?: string | null;
  module?: string | null;
  severity?: string;
  priority?: string;
  status?: string;
  assigneeId?: string | null;
  stepsToReproduce?: string;
  expectedResult?: string;
  actualResult?: string;
  /** When the bug was registered. Defaults to now. Sets `demands.createdAt`. */
  registeredAt?: string | Date | null;
  /** When the bug was resolved. Defaults to `now` when status is resolved; sets `demands.resolvedAt`. */
  resolvedAt?: string | Date | null;
  dueDate?: string | Date | null;
};

const VALID_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const VALID_PRIORITIES = ["BAIXA", "MEDIA", "ALTA", "CRITICA", "URGENTE"];

function normSeverity(v?: string) { return VALID_SEVERITIES.includes(v ?? "") ? (v as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL") : "MEDIUM"; }
function normPriority(v?: string) { return VALID_PRIORITIES.includes(v ?? "") ? (v as "BAIXA" | "MEDIA" | "ALTA" | "CRITICA" | "URGENTE") : "MEDIA"; }
function normDate(v?: string | Date | null) { if (!v) return null; const d = v instanceof Date ? v : new Date(v); return Number.isNaN(d.getTime()) ? null : d; }
function trimOrNull(v?: string | null) { const t = (v ?? "").trim(); return t || null; }

export async function createBug(input: BugCreateInput) {
  const title = (input.title ?? "").trim();
  if (!title) throw new Error("Título é obrigatório");
  const id = crypto.randomUUID();
  const now = new Date();
  const status = normBugStatus(input.status);
  const registeredAt = normDate(input.registeredAt ?? null) ?? now;
  const providedResolvedAt = normDate(input.resolvedAt ?? null);
  const resolvedAt = providedResolvedAt ?? (isBugResolvedStatus(status) ? now : null);
  await db.transaction(async (tx) => {
    await tx.insert(demands).values({
      id, title, description: trimOrNull(input.description), type: "BUG",
      projectId: input.projectId || null, assigneeId: input.assigneeId || null,
      priority: normPriority(input.priority), status: legacyShadow(status),
      severity: normSeverity(input.severity), dueDate: normDate(input.dueDate ?? null),
      acceptanceCriteria: null, technicalNotes: null, createdById: null, createdAt: registeredAt, updatedAt: now,
      resolvedAt, completedAt: resolvedAt,
    });
    await tx.insert(bugDetails).values({
      demandId: id, status, module: trimOrNull(input.module), stepsToReproduce: trimOrNull(input.stepsToReproduce),
      expectedResult: trimOrNull(input.expectedResult), actualResult: trimOrNull(input.actualResult), createdAt: now, updatedAt: now,
    });
    await tx.insert(bugHistory).values({ id: crypto.randomUUID(), demandId: id, action: "CREATED", fromStatus: null, toStatus: status, note: null, createdAt: registeredAt });
  });
  return id;
}

export async function updateBugFull(id: string, input: BugCreateInput) {
  const [current] = await db.select().from(demands).where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!current) throw new Error("Bug não encontrado");
  const title = (input.title ?? "").trim();
  if (!title) throw new Error("Título é obrigatório");
  const [currentDetails] = await db.select().from(bugDetails).where(eq(bugDetails.demandId, id)).limit(1);
  const currentStatus = effectiveBugStatus(current.status, currentDetails?.status);
  const status = normBugStatus(input.status);
  const now = new Date();
  const statusChanged = currentStatus !== status;
  const resolved = isBugResolvedStatus(status);
  const wasResolved = isBugResolvedStatus(currentStatus);
  const registeredAt = normDate(input.registeredAt ?? null) ?? current.createdAt;
  const providedResolvedAt = normDate(input.resolvedAt ?? null);
  const resolvedAt = providedResolvedAt ?? (resolved ? now : null);

  await db.transaction(async (tx) => {
    await tx.update(demands).set({
      title, description: trimOrNull(input.description), projectId: input.projectId || null, assigneeId: input.assigneeId || null,
      severity: normSeverity(input.severity), priority: normPriority(input.priority), status: legacyShadow(status),
      dueDate: normDate(input.dueDate ?? null), createdAt: registeredAt, resolvedAt, completedAt: resolvedAt,
      reopenedCount: wasResolved && !resolved ? sql`${demands.reopenedCount} + 1` : current.reopenedCount, updatedAt: now,
    }).where(eq(demands.id, id));

    const details = {
      status, module: trimOrNull(input.module), stepsToReproduce: trimOrNull(input.stepsToReproduce),
      expectedResult: trimOrNull(input.expectedResult), actualResult: trimOrNull(input.actualResult), updatedAt: now,
    };
    if (currentDetails) await tx.update(bugDetails).set(details).where(eq(bugDetails.demandId, id));
    else await tx.insert(bugDetails).values({ demandId: id, createdAt: now, ...details });

    await tx.insert(bugHistory).values({ id: crypto.randomUUID(), demandId: id, action: statusChanged ? "STATUS_CHANGED" : "UPDATED", fromStatus: statusChanged ? currentStatus : null, toStatus: statusChanged ? status : null, note: "Bug atualizado", createdAt: now });
  });
}

export async function setBugStatus(id: string, status: string) {
  const valid = normBugStatus(status);
  const [current] = await db.select().from(demands).where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!current) throw new Error("Bug não encontrado");
  const [currentDetails] = await db.select().from(bugDetails).where(eq(bugDetails.demandId, id)).limit(1);
  const currentStatus = effectiveBugStatus(current.status, currentDetails?.status);
  if (currentStatus === valid) return;
  const now = new Date();
  const resolved = isBugResolvedStatus(valid);
  const wasResolved = isBugResolvedStatus(currentStatus);
  await db.transaction(async (tx) => {
    await tx.update(demands).set({ status: legacyShadow(valid), resolvedAt: resolved ? now : null, completedAt: resolved ? now : null, reopenedCount: wasResolved && !resolved ? sql`${demands.reopenedCount} + 1` : current.reopenedCount, updatedAt: now }).where(eq(demands.id, id));
    if (currentDetails) await tx.update(bugDetails).set({ status: valid, updatedAt: now }).where(eq(bugDetails.demandId, id));
    else await tx.insert(bugDetails).values({ demandId: id, status: valid, createdAt: now, updatedAt: now });
    await tx.insert(bugHistory).values({ id: crypto.randomUUID(), demandId: id, action: "STATUS_CHANGED", fromStatus: currentStatus, toStatus: valid, note: null, createdAt: now });
  });
}

export async function setBugPriority(id: string, priority: string) {
  const valid = normPriority(priority);
  const [current] = await db.select().from(demands).where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!current) throw new Error("Bug não encontrado");
  if (current.priority === valid) return;
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.update(demands).set({ priority: valid, updatedAt: now }).where(eq(demands.id, id));
    await tx.insert(bugHistory).values({ id: crypto.randomUUID(), demandId: id, action: "UPDATED", fromStatus: current.status, toStatus: current.status, note: "Prioridade atualizada", createdAt: now });
  });
}

export async function deleteBug(id: string) {
  const [current] = await db.select().from(demands).where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!current) return false;
  try {
    const evidence = await db.select().from(attachments).where(and(eq(attachments.entityType, "demand"), eq(attachments.entityId, id)));
    if (evidence.length) { const { deleteAttachment } = await import("@/modules/attachments/service"); for (const attachment of evidence) { await deleteAttachment(attachment.id, { entityType: "demand", entityId: id }).catch(() => undefined); } }
  } catch { /* best-effort */ }
  await db.delete(demands).where(and(eq(demands.id, id), eq(demands.type, "BUG")));
  return true;
}

export async function addBugComment(id: string, content: string, authorName = "Eliatan") {
  const body = content.trim();
  if (!body) throw new Error("Comentário vazio");
  const [current] = await db.select({ id: demands.id }).from(demands).where(and(eq(demands.id, id), eq(demands.type, "BUG"))).limit(1);
  if (!current) throw new Error("Bug não encontrado");
  const now = new Date();
  await db.insert(bugComments).values({ id: crypto.randomUUID(), bugId: id, authorName: authorName.trim() || "Eliatan", content: body, createdAt: now, updatedAt: now });
  await db.insert(bugHistory).values({ id: crypto.randomUUID(), demandId: id, action: "COMMENT", fromStatus: null, toStatus: null, note: body.slice(0, 500), createdAt: now });
  await db.update(demands).set({ updatedAt: now }).where(eq(demands.id, id));
}

/* ============================ QA Dashboard ============================ */

export async function getBugQaDashboard() {
  const bugs = await db.select({ id: demands.id, sharedStatus: demands.status, severity: demands.severity, createdAt: demands.createdAt, completedAt: demands.completedAt, resolvedAt: demands.resolvedAt, detailsStatus: bugDetails.status })
    .from(demands).leftJoin(bugDetails, eq(bugDetails.demandId, demands.id)).where(eq(demands.type, "BUG"));
  const statusOf = (b: { sharedStatus: string; detailsStatus: string | null }) => effectiveBugStatus(b.sharedStatus, b.detailsStatus);

  const total = bugs.length;
  const canceled = bugs.filter((b) => b.sharedStatus === "CANCELADA").length;
  const open = bugs.filter((b) => statusOf(b) !== "FECHADO").length; // canceled legacy? keep honest open check
  const inDevelopment = bugs.filter((b) => statusOf(b) === "EM_DESENVOLVIMENTO").length;
  const corrected = bugs.filter((b) => statusOf(b) === "CORRIGIDO").length;
  const awaitingRetest = bugs.filter((b) => statusOf(b) === "AGUARDANDO_RETESTE").length;
  const reproved = bugs.filter((b) => statusOf(b) === "REPROVADO").length;
  const critical = bugs.filter((b) => (b.severity ?? "").toUpperCase() === "CRITICAL" && statusOf(b) !== "FECHADO").length;
  const resolved = bugs.filter((b) => isBugResolvedStatus(statusOf(b))).length;
  const denominator = total - canceled;
  const resolutionRate = denominator ? Math.round((resolved / denominator) * 100) : null;
  return { total, open, inDevelopment, corrected, awaitingRetest, reproved, critical, resolved, canceled, resolutionRate };
}

export async function getBugsEvolution(days = 30) {
  const DAY = 24 * 60 * 60 * 1000;
  const start = new Date(Date.now() - (days - 1) * DAY); start.setHours(0, 0, 0, 0);
  const bugs = await db.select({ createdAt: demands.createdAt, completedAt: demands.completedAt, resolvedAt: demands.resolvedAt, updatedAt: demands.updatedAt, sharedStatus: demands.status, detailsStatus: bugDetails.status })
    .from(demands).leftJoin(bugDetails, eq(bugDetails.demandId, demands.id)).where(eq(demands.type, "BUG"));
  const map = new Map<string, { date: string; label: string; created: number; resolved: number }>();
  for (let i = 0; i < days; i++) { const key = toDateKey(new Date(start.getTime() + i * DAY)); map.set(key, { date: key, label: `${key.slice(8, 10)}/${key.slice(5, 7)}`, created: 0, resolved: 0 }); }
  for (const b of bugs) {
    const createdKey = toDateKey(new Date(b.createdAt)); const createdBucket = map.get(createdKey); if (createdBucket) createdBucket.created += 1;
    const status = effectiveBugStatus(b.sharedStatus, b.detailsStatus);
    const resolvedAt = b.completedAt ?? b.resolvedAt ?? (isBugResolvedStatus(status) ? b.updatedAt : null);
    if (resolvedAt && isBugResolvedStatus(status)) { const resolvedKey = toDateKey(new Date(resolvedAt)); const resolvedBucket = map.get(resolvedKey); if (resolvedBucket) resolvedBucket.resolved += 1; }
  }
  return [...map.values()];
}

export { BUG_PRIORITY_RANK };
