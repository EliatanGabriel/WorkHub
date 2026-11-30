import { and, desc, eq, like, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  demandChecklists,
  demandHistory,
  demandPriorityValues,
  demandStatusValues,
  demandTypeValues,
  demands,
  projects,
  type DemandPriority,
  type DemandStatus,
  type DemandType,
} from "@/lib/db/schema";
import { parseDateInput } from "@/lib/dates";
import { demandFormSchema, type DemandFormValues } from "@/lib/validations/demand";

export type DemandFilters = {
  status?: string;
  projectId?: string;
  type?: string;
  priority?: string;
  q?: string;
  sort?: "updated_desc" | "updated_asc" | "due_asc" | "due_desc" | "priority_desc";
};

export async function listDemands(filters?: DemandFilters) {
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
  if (filters?.q) conditions.push(like(demands.title, `%${filters.q}%`));
  const where = conditions.length ? and(...conditions) : undefined;
  const order =
    filters?.sort === "updated_asc" ? [demands.updatedAt] :
    filters?.sort === "due_asc" ? [demands.dueDate, desc(demands.updatedAt)] :
    filters?.sort === "due_desc" ? [desc(demands.dueDate), desc(demands.updatedAt)] :
    filters?.sort === "priority_desc" ? [sql`case ${demands.priority} when 'CRITICA' then 4 when 'ALTA' then 3 when 'MEDIA' then 2 else 1 end desc`, desc(demands.updatedAt)] :
    [desc(demands.updatedAt)];
  return db.select({ demand: demands, project: projects }).from(demands)
    .leftJoin(projects, eq(demands.projectId, projects.id))
    .where(where).orderBy(...order);
}

export async function getDemandById(id: string) {
  const [row] = await db.select({ demand: demands, project: projects }).from(demands)
    .leftJoin(projects, eq(demands.projectId, projects.id))
    .where(eq(demands.id, id)).limit(1);
  if (!row) return null;
  const checklists = await db.select().from(demandChecklists).where(eq(demandChecklists.demandId, id)).orderBy(demandChecklists.position);
  const history = await db.select().from(demandHistory).where(eq(demandHistory.demandId, id)).orderBy(desc(demandHistory.createdAt)).limit(30);
  return { ...row, checklists, history };
}

export async function createDemand(input: DemandFormValues) {
  const data = demandFormSchema.parse(input);
  const now = new Date();
  const id = crypto.randomUUID();
  await db.transaction(async (tx) => {
    await tx.insert(demands).values({
      id,
      title: data.title,
      description: data.description || null,
      type: data.type,
      projectId: data.projectId || null,
      priority: data.priority,
      status: data.status,
      dueDate: parseDateInput(data.dueDate),
      acceptanceCriteria: data.acceptanceCriteria || null,
      technicalNotes: data.technicalNotes || null,
      completedAt: data.status === "CONCLUIDA" ? now : null,
      createdById: null,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(demandHistory).values({ id: crypto.randomUUID(), demandId: id, userId: null, action: "created", createdAt: now });
  });
  return id;
}

export async function updateDemand(id: string, input: DemandFormValues) {
  const data = demandFormSchema.parse(input);
  const [existing] = await db.select().from(demands).where(eq(demands.id, id)).limit(1);
  if (!existing) throw new Error("Demanda não encontrada");
  const now = new Date();
  const changes: Array<{ field: string; oldValue: string; newValue: string }> = [];
  for (const field of ["title", "type", "priority", "status", "projectId"] as const) {
    const oldV = String(existing[field] ?? "");
    const newV = String(data[field] ?? "");
    if (oldV !== newV) changes.push({ field, oldValue: oldV, newValue: newV });
  }

  await db.transaction(async (tx) => {
    await tx.update(demands).set({
      title: data.title,
      description: data.description || null,
      type: data.type,
      projectId: data.projectId || null,
      priority: data.priority,
      status: data.status,
      dueDate: parseDateInput(data.dueDate),
      acceptanceCriteria: data.acceptanceCriteria || null,
      technicalNotes: data.technicalNotes || null,
      completedAt: data.status === "CONCLUIDA" ? (existing.completedAt ?? now) : null,
      updatedAt: now,
    }).where(eq(demands.id, id));
    if (changes.length) {
      await tx.insert(demandHistory).values(changes.map((c) => ({
        id: crypto.randomUUID(), demandId: id, userId: null, action: "updated", field: c.field, oldValue: c.oldValue, newValue: c.newValue, createdAt: now,
      })));
    }
  });
}

export async function updateDemandStatus(id: string, status: string) {
  if (!demandStatusValues.includes(status as DemandStatus)) return;
  const nextStatus = status as DemandStatus;
  const [existing] = await db.select().from(demands).where(eq(demands.id, id)).limit(1);
  if (!existing) return;
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.update(demands).set({
      status: nextStatus,
      completedAt: nextStatus === "CONCLUIDA" ? (existing.completedAt ?? now) : null,
      updatedAt: now,
    }).where(eq(demands.id, id));
    if (existing.status !== status) {
      await tx.insert(demandHistory).values({
        id: crypto.randomUUID(), demandId: id, userId: null, action: "status_changed", field: "status", oldValue: existing.status, newValue: status, createdAt: now,
      });
    }
  });
}

export async function addChecklistItem(demandId: string, title: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ max: sql<number>`coalesce(max(${demandChecklists.position}), -1)` }).from(demandChecklists).where(eq(demandChecklists.demandId, demandId));
    await tx.insert(demandChecklists).values({
      id: crypto.randomUUID(), demandId, title, done: false, position: Number(row?.max ?? -1) + 1, createdAt: new Date(), updatedAt: new Date(),
    });
  });
}

export async function toggleChecklistItem(demandId: string, id: string, done: boolean) {
  const updated = await db.update(demandChecklists).set({ done, updatedAt: new Date() })
    .where(and(eq(demandChecklists.id, id), eq(demandChecklists.demandId, demandId)))
    .returning({ id: demandChecklists.id });
  if (!updated.length) throw new Error("Item de checklist não encontrado para esta demanda");
}

export async function deleteChecklistItem(demandId: string, id: string) {
  const deleted = await db.delete(demandChecklists)
    .where(and(eq(demandChecklists.id, id), eq(demandChecklists.demandId, demandId)))
    .returning({ id: demandChecklists.id });
  if (!deleted.length) throw new Error("Item de checklist não encontrado para esta demanda");
}
