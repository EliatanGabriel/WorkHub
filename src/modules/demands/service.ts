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
