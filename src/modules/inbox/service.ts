import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { inboxItems } from "@/lib/db/schema";
import { parseDateInput } from "@/lib/dates";
import { inboxFormSchema, type InboxFormValues } from "@/lib/validations/workhub2";
import { createTask } from "@/modules/tasks/service";

export async function listInboxItems(filters?: { status?: string; q?: string }) {
  const conditions = [];
  if (filters?.status) conditions.push(eq(inboxItems.status, filters.status as "NEW" | "PROCESSED" | "DISCARDED"));
  return db.select().from(inboxItems)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(inboxItems.createdAt))
    .limit(200);
}

export async function createInboxItem(input: InboxFormValues) {
  const data = inboxFormSchema.parse(input);
  const id = crypto.randomUUID();
  await db.insert(inboxItems).values({
    id,
    kind: data.kind,
    title: data.title,
    content: data.content || null,
    status: "NEW",
    projectId: data.projectId || null,
    dueDate: parseDateInput(data.dueDate),
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return id;
}

export async function setInboxStatus(id: string, status: "NEW" | "PROCESSED" | "DISCARDED") {
  await db.update(inboxItems).set({ status, updatedAt: new Date() }).where(eq(inboxItems.id, id));
}

export type ConversionTarget = "task" | "idea" | "calendar_event" | "project_document" | "work_note";

const KIND_TO_TARGET: Record<string, ConversionTarget> = {
  TASK: "task",
  IDEA: "idea",
  REMINDER: "calendar_event",
  NOTE: "project_document",
};

/** Converte um item da caixa de entrada no registro correspondente ao seu tipo, com rastreabilidade. */
export async function convertInboxItem(id: string) {
  const [item] = await db.select().from(inboxItems).where(eq(inboxItems.id, id)).limit(1);
  if (!item) throw new Error("Item da caixa de entrada não encontrado");
  if (item.convertedEntityId) throw new Error("Este item já foi convertido");

  const target = KIND_TO_TARGET[item.kind] ?? "task";
  let entityId: string;
  let entityType: ConversionTarget = target;

  if (target === "task") {
    entityId = await createTask({
      title: item.title,
      description: item.content ?? "",
      projectId: item.projectId ?? "",
      dueDate: item.dueDate ? item.dueDate.toISOString().slice(0, 10) : "",
      priority: "MEDIA",
      status: "A_FAZER",
      type: "PROFISSIONAL",
    } as Parameters<typeof createTask>[0]);
  } else if (target === "idea") {
    const { createIdea } = await import("@/modules/ideas/service");
    entityId = await createIdea({
      title: item.title,
      content: item.content ?? "",
      projectId: item.projectId ?? "",
      status: "NOVA",
      priority: "MEDIA",
      tags: "",
      isFavorite: false,
    });
  } else if (target === "calendar_event") {
    const { createCalendarEvent } = await import("@/modules/calendar/service");
    const base = item.dueDate ? new Date(item.dueDate) : new Date(Date.now() + 3_600_000);
    base.setHours(9, 0, 0, 0);
    const end = new Date(base.getTime() + 3_600_000);
    entityId = await createCalendarEvent({
      title: item.title,
      description: item.content ?? "",
      startAt: base.toISOString(),
      endAt: end.toISOString(),
      projectId: item.projectId ?? undefined,
    });
  } else if (target === "project_document" && item.projectId) {
    const { createDocument } = await import("@/modules/project-planning/service");
    entityId = await createDocument({ projectId: item.projectId, title: item.title, category: "Anotações gerais", content: item.content ?? "" });
  } else {
    const { workNotes } = await import("@/lib/db/schema");
    entityId = crypto.randomUUID();
    const now = new Date();
    await db.insert(workNotes).values({
      id: entityId,
      title: item.title,
      content: item.content ?? "",
      category: "Inbox",
      projectId: item.projectId ?? null,
      favorite: false,
      createdAt: now,
      updatedAt: now,
    });
    entityType = "work_note";
  }

  await db.update(inboxItems).set({
    status: "PROCESSED",
    convertedEntityType: entityType,
    convertedEntityId: entityId,
    updatedAt: new Date(),
  }).where(eq(inboxItems.id, id));
  return { target: entityType, entityId };
}
