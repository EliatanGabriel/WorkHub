import { and, desc, eq, like, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, milestones, projects, projectStatusValues, projectLinks, projectVersions } from "@/lib/db/schema";
import { parseDateInput } from "@/lib/dates";
import { milestoneFormSchema, parseTechnologies, projectFormSchema, projectLinkFormSchema, type MilestoneFormValues, type ProjectFormValues, type ProjectLinkFormValues } from "@/lib/validations/project";
import { deleteAttachmentsForEntity } from "@/modules/attachments/service";

function nullableText(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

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

export async function listProjectLinks(projectId: string) {
  return db.select().from(projectLinks)
    .where(eq(projectLinks.projectId, projectId))
    .orderBy(projectLinks.position, projectLinks.createdAt);
}

export async function createProjectLink(input: ProjectLinkFormValues) {
  const data = projectLinkFormSchema.parse(input);
  const [row] = await db.select({ max: sql<number>`coalesce(max(${projectLinks.position}), -1)` })
    .from(projectLinks).where(eq(projectLinks.projectId, data.projectId));
  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(projectLinks).values({
    id,
    projectId: data.projectId,
    type: data.type,
    label: data.label,
    url: data.url,
    position: Number(row?.max ?? -1) + 1,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function deleteProjectLink(id: string) {
  await db.delete(projectLinks).where(eq(projectLinks.id, id));
}

/** Cria os links tipados a partir dos campos legados link1/link2/link3, uma única vez. */
export async function migrateLegacyProjectLinks(projectId: string, legacy: Array<string | null | undefined>) {
  const existing = await listProjectLinks(projectId);
  if (existing.length > 0) return existing;
  const now = new Date();
  const values = legacy
    .map((url, index) => ({ url: (url ?? "").trim(), index }))
    .filter(({ url }) => /^https?:\/\//i.test(url))
    .map(({ url, index }) => ({
      id: crypto.randomUUID(),
      projectId,
      type: inferProjectLinkType(url),
      label: inferProjectLinkLabel(url),
      url,
      position: index,
      createdAt: now,
      updatedAt: now,
    }));
  if (values.length) await db.insert(projectLinks).values(values);
  return listProjectLinks(projectId);
}

export function inferProjectLinkType(url: string): ProjectLinkFormValues["type"] {
  const lower = url.toLowerCase();
  if (/github|gitlab|bitbucket/.test(lower)) return "REPO";
  if (/vercel|netlify|render|fly\.io|railway/.test(lower)) return "DEPLOY";
  if (/docs|notion|confluence|readme/.test(lower)) return "DOCS";
  if (/figma|dribbble|behance/.test(lower)) return "DESIGN";
  return "OTHER";
}

function inferProjectLinkLabel(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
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
    notes: nullableText(data.notes),
    problem: nullableText(data.problem),
    mainObjective: nullableText(data.mainObjective),
    targetAudience: nullableText(data.targetAudience),
    projectType: nullableText(data.projectType),
    businessModel: nullableText(data.businessModel),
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
    notes: nullableText(data.notes),
    problem: nullableText(data.problem),
    mainObjective: nullableText(data.mainObjective),
    targetAudience: nullableText(data.targetAudience),
    projectType: nullableText(data.projectType),
    businessModel: nullableText(data.businessModel),
    updatedAt: new Date(),
  }).where(eq(projects.id, id));
}

export async function archiveProject(id: string) {
  await db.update(projects).set({ status: "archived", updatedAt: new Date() }).where(eq(projects.id, id));
}

export async function deleteProject(id: string) {
  // Arquivos primeiro; metadados só somem após o arquivo sair do storage.
  await deleteAttachmentsForEntity("project", id);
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

/** Registro de atividade diretamente ligado ao projeto (entityId = projeto). */
export async function getProjectActivities(projectId: string, limit = 10) {
  const { activityLogs } = await import("@/lib/db/schema");
  return db
    .select()
    .from(activityLogs)
    .where(eq(activityLogs.entityId, projectId))
    .orderBy(desc(activityLogs.createdAt))
    .limit(limit);
}
