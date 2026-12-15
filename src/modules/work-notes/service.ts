import { and, desc, eq, like, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projects, workNotes } from "@/lib/db/schema";

export async function listWorkNotes(filters: { q?: string; projectId?: string } = {}) {
  const conditions = [];
  if (filters.projectId) conditions.push(eq(workNotes.projectId, filters.projectId));
  if (filters.q) {
    const term = `%${filters.q}%`;
    conditions.push(or(like(workNotes.title, term), like(workNotes.content, term)));
  }
  return db
    .select({ note: workNotes, project: projects })
    .from(workNotes)
    .leftJoin(projects, eq(workNotes.projectId, projects.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(workNotes.updatedAt))
    .limit(200);
}
