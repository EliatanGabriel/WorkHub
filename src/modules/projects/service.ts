import { and, desc, eq, like, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, milestones, projects, projectStatusValues, projectVersions } from "@/lib/db/schema";
import { parseDateInput } from "@/lib/dates";
import { milestoneFormSchema, parseTechnologies, projectFormSchema, type MilestoneFormValues, type ProjectFormValues } from "@/lib/validations/project";

export async function listProjects(filters?: { status?: string; category?: string; q?: string }) {
  const conditions = [];
  if (filters?.status && projectStatusValues.includes(filters.status as (typeof projectStatusValues)[number])) {
    conditions.push(eq(projects.status, filters.status as (typeof projectStatusValues)[number]));
  }
  if (filters?.category) conditions.push(eq(projects.category, filters.category));
  if (filters?.q) conditions.push(like(projects.name, `%${filters.q}%`));
  const where = conditions.length ? and(...conditions) : undefined;
  return db.select().from(projects).where(where).orderBy(desc(projects.updatedAt));
}

export async function getProjectById(id: string) {
  const [project] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return project ?? null;
}

export async function listProjectVersions(projectId?: string) {
  const where = projectId ? eq(projectVersions.projectId, projectId) : undefined;
  return db.select({ id: projectVersions.id, projectId: projectVersions.projectId, name: projectVersions.name })
    .from(projectVersions).where(where).orderBy(desc(projectVersions.createdAt));
}

export async function listMilestones(projectId?: string) {
  const where = projectId ? eq(milestones.projectId, projectId) : undefined;
  return db.select({ id: milestones.id, projectId: milestones.projectId, name: milestones.name })
    .from(milestones).where(where).orderBy(desc(milestones.createdAt));
}

export async function listMilestoneDetails(projectId?: string) {
  const where = projectId ? eq(milestones.projectId, projectId) : undefined;
  return db.select().from(milestones).where(where).orderBy(desc(milestones.createdAt));
}

export async function createMilestone(input: MilestoneFormValues) {
  const data = milestoneFormSchema.parse(input);
  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(milestones).values({
    id,
    projectId: data.projectId,
    name: data.name,
    goal: data.goal || null,
    kind: data.kind,
    status: data.status,
    startDate: parseDateInput(data.startDate),
    endDate: parseDateInput(data.endDate),
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateMilestone(id: string, input: MilestoneFormValues) {
  const data = milestoneFormSchema.parse(input);
  await db.update(milestones).set({
    projectId: data.projectId,
    name: data.name,
    goal: data.goal || null,
    kind: data.kind,
    status: data.status,
    startDate: parseDateInput(data.startDate),
    endDate: parseDateInput(data.endDate),
    updatedAt: new Date(),
  }).where(eq(milestones.id, id));
}

export async function deleteMilestone(id: string) {
  await db.delete(milestones).where(eq(milestones.id, id));
}

export async function createProject(input: ProjectFormValues) {
  const data = projectFormSchema.parse(input);
  const now = new Date();
  const id = crypto.randomUUID();
  await db.insert(projects).values({
    id,
    name: data.name,
    description: data.description || null,
    identifier: data.identifier.toUpperCase(),
    category: data.category || null,
    status: data.status,
    technologies: parseTechnologies(data.technologies),
    link1: data.link1 || null,
    link2: data.link2 || null,
    link3: data.link3 || null,
    startDate: parseDateInput(data.startDate),
    endDate: parseDateInput(data.endDate),
    notes: data.notes || null,
    createdById: null,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateProject(id: string, input: ProjectFormValues) {
  const data = projectFormSchema.parse(input);
  await db.update(projects).set({
    name: data.name,
    description: data.description || null,
    identifier: data.identifier.toUpperCase(),
    category: data.category || null,
    status: data.status,
    technologies: parseTechnologies(data.technologies),
    link1: data.link1 || null,
    link2: data.link2 || null,
    link3: data.link3 || null,
    startDate: parseDateInput(data.startDate),
    endDate: parseDateInput(data.endDate),
    notes: data.notes || null,
    updatedAt: new Date(),
  }).where(eq(projects.id, id));
}

export async function archiveProject(id: string) {
  await db.update(projects).set({ status: "archived", updatedAt: new Date() }).where(eq(projects.id, id));
}

export async function deleteProject(id: string) {
  await db.delete(projects).where(eq(projects.id, id));
}

export async function getProjectStats() {
  const [row] = await db.select({
    total: sql<number>`count(*)`,
    active: sql<number>`sum(case when ${projects.status} = 'active' then 1 else 0 end)`,
    paused: sql<number>`sum(case when ${projects.status} = 'paused' then 1 else 0 end)`,
    completed: sql<number>`sum(case when ${projects.status} = 'completed' then 1 else 0 end)`,
    notStarted: sql<number>`sum(case when ${projects.status} = 'not_started' then 1 else 0 end)`,
  }).from(projects);
  return {
    total: Number(row?.total ?? 0),
    active: Number(row?.active ?? 0),
    paused: Number(row?.paused ?? 0),
    completed: Number(row?.completed ?? 0),
    notStarted: Number(row?.notStarted ?? 0),
  };
}

export async function getProjectDemandSummary(projectId: string) {
  const rows = await db.select({ status: demands.status, count: sql<number>`count(*)` })
    .from(demands).where(eq(demands.projectId, projectId)).groupBy(demands.status);
  const summary = { BACKLOG: 0, A_FAZER: 0, EM_ANDAMENTO: 0, EM_REVISAO: 0, CONCLUIDA: 0, CANCELADA: 0, total: 0, open: 0 };
  for (const r of rows) {
    const count = Number(r.count ?? 0);
    if (r.status in summary) (summary as Record<string, number>)[r.status] = count;
    summary.total += count;
    if (!["CONCLUIDA", "CANCELADA"].includes(r.status)) summary.open += count;
  }
  return summary;
}
