import { and, desc, eq, like, or, isNull, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { categories, knowledgeNotes, projects } from "@/lib/db/schema";
import { knowledgeNoteFormSchema, type KnowledgeNoteFormValues } from "@/lib/validations/organization";

export type KnowledgeFilters = { q?: string; categoryId?: string; projectId?: string; favorites?: boolean; archived?: boolean };

function parseTags(tags?: string) { return (tags ?? "").split(",").map((t) => t.trim()).filter(Boolean).slice(0, 20); }

export async function listKnowledgeNotes(filters?: KnowledgeFilters) {
  const cond: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (filters?.archived) cond.push(isNotNull(knowledgeNotes.archivedAt)); else cond.push(isNull(knowledgeNotes.archivedAt));
  if (filters?.categoryId) cond.push(eq(knowledgeNotes.categoryId, filters.categoryId));
  if (filters?.projectId) cond.push(eq(knowledgeNotes.projectId, filters.projectId));
  if (filters?.favorites) cond.push(eq(knowledgeNotes.isFavorite, true));
  if (filters?.q) cond.push(or(like(knowledgeNotes.title, `%${filters.q}%`), like(knowledgeNotes.content, `%${filters.q}%`)));
  return db.select({ note: knowledgeNotes, category: categories, project: projects }).from(knowledgeNotes)
    .leftJoin(categories, eq(knowledgeNotes.categoryId, categories.id)).leftJoin(projects, eq(knowledgeNotes.projectId, projects.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(desc(knowledgeNotes.updatedAt));
}

export async function getKnowledgeNoteById(id: string) {
  const [row] = await db.select({ note: knowledgeNotes, category: categories, project: projects }).from(knowledgeNotes)
    .leftJoin(categories, eq(knowledgeNotes.categoryId, categories.id)).leftJoin(projects, eq(knowledgeNotes.projectId, projects.id))
    .where(eq(knowledgeNotes.id, id)).limit(1);
  return row ?? null;
}

export async function createKnowledgeNote(input: KnowledgeNoteFormValues) {
  const data = knowledgeNoteFormSchema.parse(input); const id = crypto.randomUUID(); const now = new Date();
  await db.insert(knowledgeNotes).values({ id, title: data.title, content: data.content || "", categoryId: data.categoryId || null, projectId: data.projectId || null, tags: parseTags(data.tags), isFavorite: !!data.isFavorite, createdAt: now, updatedAt: now });
  return id;
}

export async function updateKnowledgeNote(id: string, input: KnowledgeNoteFormValues) {
  const data = knowledgeNoteFormSchema.parse(input);
  await db.update(knowledgeNotes).set({ title: data.title, content: data.content || "", categoryId: data.categoryId || null, projectId: data.projectId || null, tags: parseTags(data.tags), isFavorite: !!data.isFavorite, updatedAt: new Date() }).where(eq(knowledgeNotes.id, id));
}

export async function toggleKnowledgeFavorite(id: string, value: boolean) { await db.update(knowledgeNotes).set({ isFavorite: value, updatedAt: new Date() }).where(eq(knowledgeNotes.id, id)); }
export async function archiveKnowledgeNote(id: string) { await db.update(knowledgeNotes).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(knowledgeNotes.id, id)); }
/** Restore an archived note; preserves all content, tags, category and project links. */
export async function unarchiveKnowledgeNote(id: string) { await db.update(knowledgeNotes).set({ archivedAt: null, updatedAt: new Date() }).where(eq(knowledgeNotes.id, id)); }
export async function deleteKnowledgeNote(id: string) { await db.delete(knowledgeNotes).where(eq(knowledgeNotes.id, id)); }
