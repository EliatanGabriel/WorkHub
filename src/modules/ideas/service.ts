import { and, desc, eq, isNotNull, isNull, like, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projectIdeas, projects } from "@/lib/db/schema";
import { projectIdeaFormSchema, type ProjectIdeaFormValues } from "@/lib/validations/organization";

export type IdeaFilters = {
  q?: string;
  projectId?: string;
  status?: string;
  favorites?: boolean;
  archived?: boolean;
};

function parseTags(tags?: string) {
  return (tags ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20);
}

export async function listIdeas(filters?: IdeaFilters) {
  const conditions = [];
  if (filters?.archived) conditions.push(isNotNull(projectIdeas.archivedAt));
  else conditions.push(isNull(projectIdeas.archivedAt));
  if (filters?.projectId) conditions.push(eq(projectIdeas.projectId, filters.projectId));
  if (filters?.status) conditions.push(eq(projectIdeas.status, filters.status as "NOVA" | "EM_ANALISE" | "APROVADA" | "DESCARTADA"));
  if (filters?.favorites) conditions.push(eq(projectIdeas.isFavorite, true));
  if (filters?.q) conditions.push(or(like(projectIdeas.title, `%${filters.q}%`), like(projectIdeas.content, `%${filters.q}%`)));

  return db.select({ idea: projectIdeas, project: projects })
    .from(projectIdeas)
    .leftJoin(projects, eq(projectIdeas.projectId, projects.id))
    .where(and(...conditions))
    .orderBy(desc(projectIdeas.updatedAt));
}

export async function getIdeaById(id: string) {
  const [row] = await db.select({ idea: projectIdeas, project: projects })
    .from(projectIdeas)
    .leftJoin(projects, eq(projectIdeas.projectId, projects.id))
    .where(eq(projectIdeas.id, id))
    .limit(1);
  return row ?? null;
}

export async function createIdea(input: ProjectIdeaFormValues) {
  const data = projectIdeaFormSchema.parse(input);
  const id = crypto.randomUUID();
  const now = new Date();
  await db.insert(projectIdeas).values({
    id,
    title: data.title,
    content: data.content || "",
    projectId: data.projectId || null,
    status: data.status,
    priority: data.priority,
    tags: parseTags(data.tags),
    isFavorite: !!data.isFavorite,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateIdea(id: string, input: ProjectIdeaFormValues) {
  const data = projectIdeaFormSchema.parse(input);
  await db.update(projectIdeas).set({
    title: data.title,
    content: data.content || "",
    projectId: data.projectId || null,
    status: data.status,
    priority: data.priority,
    tags: parseTags(data.tags),
    isFavorite: !!data.isFavorite,
    updatedAt: new Date(),
  }).where(eq(projectIdeas.id, id));
}

export async function toggleIdeaFavorite(id: string, value: boolean) {
  await db.update(projectIdeas).set({ isFavorite: value, updatedAt: new Date() }).where(eq(projectIdeas.id, id));
}

export async function setIdeaStatus(id: string, status: "NOVA" | "EM_ANALISE" | "APROVADA" | "DESCARTADA") {
  await db.update(projectIdeas).set({ status, updatedAt: new Date() }).where(eq(projectIdeas.id, id));
}

export async function archiveIdea(id: string) {
  await db.update(projectIdeas).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(projectIdeas.id, id));
}

export async function unarchiveIdea(id: string) {
  await db.update(projectIdeas).set({ archivedAt: null, updatedAt: new Date() }).where(eq(projectIdeas.id, id));
}

export async function deleteIdea(id: string) {
  await db.delete(projectIdeas).where(eq(projectIdeas.id, id));
}

export function ideaOriginMarker(ideaId: string): string {
  return `Origem: ideia ${ideaId}`;
}

/** Converte a ideia em demanda (idempotente pelo marcador de origem). */
export async function convertIdeaToDemand(ideaId: string, type: "BUG" | "MELHORIA" | "IMPLEMENTACAO" | "TAREFA") {
  const { createDemand, findDemandByTechnicalMarker } = await import("@/modules/demands/service");
  const marker = ideaOriginMarker(ideaId);
  const existing = await findDemandByTechnicalMarker(marker);
  if (existing) return { demandId: existing.id, duplicate: true };
  const [idea] = await db.select().from(projectIdeas).where(eq(projectIdeas.id, ideaId)).limit(1);
  if (!idea) throw new Error("Ideia não encontrada");
  const demandId = await createDemand({
    title: idea.title,
    description: idea.content ?? "",
    type,
    priority: idea.priority,
    status: "BACKLOG",
    projectId: idea.projectId ?? "",
    assigneeId: "",
    milestoneId: "",
    dueDate: "",
    acceptanceCriteria: "",
    technicalNotes: marker,
  });
  await setIdeaStatus(ideaId, "APROVADA");
  return { demandId, duplicate: false };
}
