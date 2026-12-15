import { and, desc, eq, like, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/lib/db/client";
import {
  demandChecklists,
  demandPriorityValues,
  demandStatusValues,
  demandTypeValues,
  demands,
  milestones,
  projects,
  users,
  type DemandPriority,
  type DemandStatus,
  type DemandType,
} from "@/lib/db/schema";

const assigneeUser = alias(users, "demand_assignee");

export type DemandJoinRow = {
  demand: typeof demands.$inferSelect;
  project: { id: string; name: string } | null;
  assignee: { id: string; name: string; email: string } | null;
  milestone: { id: string; name: string; kind: string; status: string } | null;
};

export type DemandFilters = {
  status?: string;
  projectId?: string;
  type?: string;
  priority?: string;
  assigneeId?: string;
  milestoneId?: string;
  q?: string;
  sort?: "updated_desc" | "updated_asc" | "due_asc" | "due_desc" | "priority_desc";
};

function demandJoins() {
  return {
    project: { id: projects.id, name: projects.name },
    assignee: { id: assigneeUser.id, name: assigneeUser.name, email: assigneeUser.email },
    milestone: { id: milestones.id, name: milestones.name, kind: milestones.kind, status: milestones.status },
  };
}

function applyDemandJoins(query: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return query
    .leftJoin(projects, eq(demands.projectId, projects.id))
    .leftJoin(assigneeUser, eq(demands.assigneeId, assigneeUser.id))
    .leftJoin(milestones, eq(demands.milestoneId, milestones.id));
}

export async function listDemands(filters?: DemandFilters): Promise<DemandJoinRow[]> {
  const conditions = [];
  if (filters?.status && demandStatusValues.includes(filters.status as DemandStatus)) {
    conditions.push(eq(demands.status, filters.status as DemandStatus));
  }
  if (filters?.projectId) conditions.push(eq(demands.projectId, filters.projectId));
  if (filters?.type && demandTypeValues.includes(filters.type as DemandType)) {
    conditions.push(eq(demands.type, filters.type as DemandType));
  }
  if (filters?.priority && demandPriorityValues.includes(filters.priority as DemandPriority)) {
    conditions.push(eq(demands.priority, filters.priority as DemandPriority));
  }
  if (filters?.assigneeId) conditions.push(eq(demands.assigneeId, filters.assigneeId));
  if (filters?.milestoneId) conditions.push(eq(demands.milestoneId, filters.milestoneId));
  if (filters?.q) conditions.push(like(demands.title, `%${filters.q}%`));
  const where = conditions.length ? and(...conditions) : undefined;
  const order =
    filters?.sort === "updated_asc" ? [demands.updatedAt] :
    filters?.sort === "due_asc" ? [demands.dueDate, desc(demands.updatedAt)] :
    filters?.sort === "due_desc" ? [desc(demands.dueDate), desc(demands.updatedAt)] :
    filters?.sort === "priority_desc" ? [sql`case ${demands.priority} when 'CRITICA' then 4 when 'ALTA' then 3 when 'MEDIA' then 2 else 1 end desc`, desc(demands.updatedAt)] :
    [desc(demands.updatedAt)];
  return applyDemandJoins(db.select({ demand: demands, ...demandJoins() }).from(demands))
    .where(where).orderBy(...order);
}

export async function listDemandChecklistProgress() {
  return db.select({
    demandId: demandChecklists.demandId,
    total: sql<number>`count(*)`,
    done: sql<number>`coalesce(sum(case when ${demandChecklists.done} = 1 then 1 else 0 end), 0)`,
  }).from(demandChecklists).groupBy(demandChecklists.demandId);
}

/* ============================ Escrita (Etapa 4) ============================ */

import { bugDetails, bugHistory, workflowStages } from "@/lib/db/schema";
import { demandFormSchema, type DemandFormValues } from "@/lib/validations/demand";
import { kanbanStatus } from "@/lib/bugs";
import { parseDateInput } from "@/lib/dates";

export type DemandInput = DemandFormValues & { severity?: string; workflowStageId?: string | null };

const BUG_SEVERITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;

export async function createDemand(input: DemandInput): Promise<string> {
  const data = demandFormSchema.parse(input);
  const id = crypto.randomUUID();
  const now = new Date();
  const severity = input.severity && (BUG_SEVERITIES as readonly string[]).includes(input.severity) ? input.severity : null;
  await db.transaction(async (tx) => {
    await tx.insert(demands).values({
      id,
      title: data.title,
      description: data.description || null,
      type: data.type,
      projectId: data.projectId || null,
      assigneeId: data.assigneeId || null,
      milestoneId: data.milestoneId || null,
      priority: data.priority,
      status: data.status,
      dueDate: parseDateInput(data.dueDate),
      acceptanceCriteria: data.acceptanceCriteria || null,
      technicalNotes: data.technicalNotes || null,
      severity: data.type === "BUG" ? (severity as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL" | null) : null,
      workflowStageId: input.workflowStageId || null,
      createdAt: now,
      updatedAt: now,
    });
    if (data.type === "BUG") {
      const bugStatus = kanbanStatus(data.status);
      await tx.insert(bugDetails).values({
        demandId: id,
        status: bugStatus as "ABERTO",
        createdAt: now,
        updatedAt: now,
      });
      await tx.insert(bugHistory).values({
        id: crypto.randomUUID(),
        demandId: id,
        action: "CREATED",
        fromStatus: null,
        toStatus: bugStatus,
        createdAt: now,
      });
    }
  });
  return id;
}

export async function getDemandById(id: string) {
  const [row] = await applyDemandJoins(db.select({ demand: demands, ...demandJoins() }).from(demands))
    .where(eq(demands.id, id))
    .limit(1);
  if (!row) return null;
  const [details] = await db.select().from(bugDetails).where(eq(bugDetails.demandId, id)).limit(1);
  const checklists = await db.select().from(demandChecklists).where(eq(demandChecklists.demandId, id)).orderBy(demandChecklists.position);
  return { ...row, details: details ?? null, checklists };
}

export async function findDemandByTechnicalMarker(marker: string) {
  const [row] = await db
    .select({ id: demands.id, type: demands.type })
    .from(demands)
    .where(like(demands.technicalNotes, `%${marker}%`))
    .limit(1);
  return row ?? null;
}

export async function updateDemand(id: string, input: DemandInput): Promise<void> {
  const data = demandFormSchema.parse(input);
  const [existing] = await db.select().from(demands).where(eq(demands.id, id)).limit(1);
  if (!existing) throw new Error("Demanda não encontrada");
  if (existing.type === "BUG") throw new Error("Bugs são editados no fluxo de bugs");
  await db.update(demands).set({
    title: data.title,
    description: data.description || null,
    projectId: data.projectId || null,
    assigneeId: data.assigneeId || null,
    milestoneId: data.milestoneId || null,
    priority: data.priority,
    status: data.status,
    dueDate: parseDateInput(data.dueDate),
    acceptanceCriteria: data.acceptanceCriteria || null,
    technicalNotes: data.technicalNotes || null,
    updatedAt: new Date(),
  }).where(eq(demands.id, id));
  if (input.workflowStageId !== undefined) {
    await setDemandWorkflowStage(id, input.workflowStageId || null);
  }
}

export async function deleteDemand(id: string): Promise<void> {
  const [existing] = await db.select({ type: demands.type }).from(demands).where(eq(demands.id, id)).limit(1);
  if (!existing) throw new Error("Demanda não encontrada");
  if (existing.type === "BUG") throw new Error("Bugs são excluídos no fluxo de bugs");
  const { deleteAttachmentsForEntity } = await import("@/modules/attachments/service");
  await deleteAttachmentsForEntity("demand", id);
  await db.delete(demands).where(eq(demands.id, id));
}

/** Atribui etapa de workflow à demanda, sincronizando o status legado/detalhes. */
export async function setDemandWorkflowStage(id: string, stageId: string | null): Promise<void> {
  const [demand] = await db.select().from(demands).where(eq(demands.id, id)).limit(1);
  if (!demand) throw new Error("Demanda não encontrada");
  if (!stageId) {
    await db.update(demands).set({ workflowStageId: null, updatedAt: new Date() }).where(eq(demands.id, id));
    return;
  }
  const [stage] = await db.select().from(workflowStages).where(eq(workflowStages.id, stageId)).limit(1);
  if (!stage || stage.entityType !== "DEMAND") throw new Error("Etapa de workflow inválida para demandas");
  if (stage.projectId && demand.projectId && stage.projectId !== demand.projectId) {
    throw new Error("Etapa pertence a outro projeto");
  }
  const now = new Date();
  const legacyStatus = stage.isFinal ? "CONCLUIDA" : stage.position === 0 ? "A_FAZER" : "EM_ANDAMENTO";
  const bugStatus = stage.isFinal ? "FECHADO" : stage.position === 0 ? "ABERTO" : "EM_DESENVOLVIMENTO";
  await db.transaction(async (tx) => {
    await tx.update(demands).set({
      workflowStageId: stage.id,
      status: legacyStatus as "CONCLUIDA",
      completedAt: stage.isFinal ? (demand.completedAt ?? now) : null,
      resolvedAt: stage.isFinal ? (demand.resolvedAt ?? now) : demand.resolvedAt,
      updatedAt: now,
    }).where(eq(demands.id, id));
    if (demand.type === "BUG") {
      const [details] = await tx.select().from(bugDetails).where(eq(bugDetails.demandId, id)).limit(1);
      if (details) {
        await tx.update(bugDetails).set({ status: bugStatus as "ABERTO", updatedAt: now }).where(eq(bugDetails.demandId, id));
      }
    }
  });
}
