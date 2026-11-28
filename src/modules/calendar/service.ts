import { and, asc, eq, gte, lte } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { calendarEvents, categories, projects } from "@/lib/db/schema";
import { parseDateTimeInput } from "@/lib/dates";
import { calendarEventFormSchema, type CalendarEventFormValues } from "@/lib/validations/organization";

export async function listCalendarEvents(range?: { from?: Date; to?: Date; projectId?: string }) {
  const cond: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (range?.from) cond.push(gte(calendarEvents.startAt, range.from));
  if (range?.to) cond.push(lte(calendarEvents.startAt, range.to));
  if (range?.projectId) cond.push(eq(calendarEvents.projectId, range.projectId));
  return db.select({ event: calendarEvents, category: categories, project: projects }).from(calendarEvents)
    .leftJoin(categories, eq(calendarEvents.categoryId, categories.id))
    .leftJoin(projects, eq(calendarEvents.projectId, projects.id))
    .where(cond.length ? and(...cond) : undefined).orderBy(asc(calendarEvents.startAt));
}

export async function getCalendarEventById(id: string) {
  const [row] = await db.select({ event: calendarEvents, category: categories, project: projects }).from(calendarEvents)
    .leftJoin(categories, eq(calendarEvents.categoryId, categories.id)).leftJoin(projects, eq(calendarEvents.projectId, projects.id))
    .where(eq(calendarEvents.id, id)).limit(1);
  return row ?? null;
}

export async function createCalendarEvent(input: CalendarEventFormValues) {
  const data = calendarEventFormSchema.parse(input);
  const id = crypto.randomUUID(); const now = new Date();
  await db.insert(calendarEvents).values({ id, title: data.title, description: data.description || null, startAt: parseDateTimeInput(data.startAt) ?? now, endAt: parseDateTimeInput(data.endAt), categoryId: data.categoryId || null, projectId: data.projectId || null, type: data.type, createdAt: now, updatedAt: now });
  return id;
}

export async function updateCalendarEvent(id: string, input: CalendarEventFormValues) {
  const data = calendarEventFormSchema.parse(input);
  await db.update(calendarEvents).set({ title: data.title, description: data.description || null, startAt: parseDateTimeInput(data.startAt) ?? new Date(), endAt: parseDateTimeInput(data.endAt), categoryId: data.categoryId || null, projectId: data.projectId || null, type: data.type, updatedAt: new Date() }).where(eq(calendarEvents.id, id));
}

export async function deleteCalendarEvent(id: string) { await db.delete(calendarEvents).where(eq(calendarEvents.id, id)); }

export async function getUpcomingEvents(limit = 5) {
  const now = new Date();
  return db.select({ event: calendarEvents, project: projects }).from(calendarEvents).leftJoin(projects, eq(calendarEvents.projectId, projects.id))
    .where(gte(calendarEvents.startAt, now)).orderBy(asc(calendarEvents.startAt)).limit(limit);
}
