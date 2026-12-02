import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projectVersions, projects, releaseChecklists } from "@/lib/db/schema";
import { releaseFormSchema, type ReleaseFormValues } from "@/lib/validations/workhub2";
import { parseDateInput } from "@/lib/dates";

export async function listReleases(projectId?: string) {
  const rows = await db.select({ version: projectVersions, project: projects })
    .from(projectVersions)
    .leftJoin(projects, eq(projectVersions.projectId, projects.id))
    .where(projectId ? eq(projectVersions.projectId, projectId) : undefined)
    .orderBy(desc(projectVersions.createdAt))
    .limit(200);
  const checklists = await db.select().from(releaseChecklists).orderBy(asc(releaseChecklists.position));
  return rows.map((row) => ({ ...row, checklist: checklists.filter((c) => c.versionId === row.version.id) }));
}

export async function getRelease(id: string) {
  const [row] = await db.select({ version: projectVersions, project: projects }).from(projectVersions).leftJoin(projects, eq(projectVersions.projectId, projects.id)).where(eq(projectVersions.id, id)).limit(1);
  if (!row) return null;
  const checklist = await db.select().from(releaseChecklists).where(eq(releaseChecklists.versionId, id)).orderBy(asc(releaseChecklists.position));
  return { version: row.version, project: row.project, checklist };
}

export async function createRelease(input: ReleaseFormValues) {
  const data = releaseFormSchema.parse(input);
  const id = crypto.randomUUID();
  await db.insert(projectVersions).values({
    id,
    projectId: data.projectId,
    name: data.name,
    description: data.description || null,
    number: data.number || null,
    status: data.status,
    targetDate: parseDateInput(data.targetDate),
    releasedAt: data.status === "RELEASED" ? new Date() : null,
    changelog: data.changelog || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return id;
}

export async function updateRelease(id: string, input: ReleaseFormValues) {
  const data = releaseFormSchema.parse(input);
  await db.update(projectVersions).set({
    name: data.name, description: data.description || null, number: data.number || null,
    status: data.status, targetDate: parseDateInput(data.targetDate),
    releasedAt: data.status === "RELEASED" ? new Date() : null,
    changelog: data.changelog || null, updatedAt: new Date(),
  }).where(eq(projectVersions.id, id));
}

export async function deleteRelease(id: string) {
  await db.delete(releaseChecklists).where(eq(releaseChecklists.versionId, id));
  await db.delete(projectVersions).where(eq(projectVersions.id, id));
}

export async function addReleaseChecklistItem(versionId: string, title: string) {
  const id = crypto.randomUUID();
  await db.insert(releaseChecklists).values({ id, versionId, title, done: false, position: 0, createdAt: new Date() });
  return id;
}

export async function toggleReleaseChecklistItem(id: string, done: boolean) {
  await db.update(releaseChecklists).set({ done }).where(eq(releaseChecklists.id, id));
}

export async function deleteReleaseChecklistItem(id: string) {
  await db.delete(releaseChecklists).where(eq(releaseChecklists.id, id));
}
