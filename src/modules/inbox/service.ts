import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { inboxItems } from "@/lib/db/schema";
import { parseDateInput } from "@/lib/dates";
import { inboxFormSchema, type InboxFormValues } from "@/lib/validations/workhub2";
import { createTask } from "@/modules/tasks/service";
import { createDemand } from "@/modules/demands/service";
import { createKnowledgeNote } from "@/modules/knowledge/service";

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

export type ConversionTarget = "task" | "demand" | "note";

/** Converte um item da caixa de entrada em registro real, mantendo rastreabilidade. */
export async function convertInboxItem(id: string, target: ConversionTarget) {
  const [item] = await db.select().from(inboxItems).where(eq(inboxItems.id, id)).limit(1);
  if (!item) throw new Error("Item da caixa de entrada não encontrado");
  if (item.convertedEntityId) throw new Error("Este item já foi convertido");

  let entityId: string;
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
  } else if (target === "demand") {
    entityId = await createDemand({
      title: item.title,
      description: item.content ?? "",
      projectId: item.projectId ?? "",
      type: "TAREFA",
      priority: "MEDIA",
      status: "BACKLOG",
      dueDate: item.dueDate ? item.dueDate.toISOString().slice(0, 10) : "",
    } as Parameters<typeof createDemand>[0]);
  } else {
    entityId = await createKnowledgeNote({
      title: item.title,
      content: item.content ?? "",
      projectId: item.projectId ?? "",
      tags: "inbox",
      isFavorite: false,
    } as Parameters<typeof createKnowledgeNote>[0]);
  }

  await db.update(inboxItems).set({
    status: "PROCESSED",
    convertedEntityType: target,
    convertedEntityId: entityId,
    updatedAt: new Date(),
  }).where(eq(inboxItems.id, id));
  return { target, entityId };
}
