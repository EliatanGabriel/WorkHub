import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, notifications, tasks } from "@/lib/db/schema";
import { getSettingsSection } from "@/modules/settings/service";
import { notificationPreferencesSchema, type NotificationPreferences } from "@/lib/validations/workhub2";

export type NotificationInput = {
  type: string;
  title: string;
  message?: string;
  entityType?: string;
  entityId?: string;
  link?: string;
  dedupeKey: string;
};

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const stored = await getSettingsSection("notifications");
  const parsed = notificationPreferencesSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : notificationPreferencesSchema.parse({});
}

export async function listNotifications(filters?: { unreadOnly?: boolean; limit?: number }) {
  const conditions = [];
  if (filters?.unreadOnly) conditions.push(eq(notifications.isRead, false));
  return db.select().from(notifications)
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(notifications.createdAt))
    .limit(filters?.limit ?? 100);
}

export async function countUnread() {
  const rows = await db.select().from(notifications).where(eq(notifications.isRead, false)).limit(1000);
  return rows.length;
}

/** Insere com dedupe: se a chave já existir, não cria duplicata. */
export async function createNotification(input: NotificationInput) {
  const [existing] = await db.select({ id: notifications.id }).from(notifications).where(eq(notifications.dedupeKey, input.dedupeKey)).limit(1);
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  await db.insert(notifications).values({
    id, type: input.type, title: input.title, message: input.message ?? null,
    entityType: input.entityType ?? null, entityId: input.entityId ?? null,
    link: input.link ?? null, dedupeKey: input.dedupeKey,
    isRead: false, createdAt: new Date(),
  });
  return id;
}

export async function markNotificationRead(id: string) {
  await db.update(notifications).set({ isRead: true, readAt: new Date() }).where(eq(notifications.id, id));
}

export async function markAllNotificationsRead() {
  await db.update(notifications).set({ isRead: true, readAt: new Date() }).where(eq(notifications.isRead, false));
}

export async function deleteNotification(id: string) {
  await db.delete(notifications).where(eq(notifications.id, id));
}

/** Gera notificações de prazo a partir de tarefas e demandas, respeitando preferências. */
export async function generateDueNotifications(now = new Date()) {
  const prefs = await getNotificationPreferences();
  let created = 0;
  if (prefs.deadlines) {
    const until = new Date(now.getTime() + prefs.daysAhead * 86_400_000);
    const dueTasks = await db.select().from(tasks).where(and(eq(tasks.status, "A_FAZER"))).limit(500);
    for (const task of dueTasks) {
      if (!task.dueDate || task.dueDate > until) continue;
      const overdue = task.dueDate < now;
      await createNotification({
        type: overdue ? "TASK_OVERDUE" : "TASK_DEADLINE",
        title: overdue ? `Tarefa atrasada: ${task.title}` : `Prazo próximo: ${task.title}`,
        message: task.description ?? undefined,
        entityType: "task", entityId: task.id, link: `/tasks/${task.id}`,
        dedupeKey: `${overdue ? "overdue" : "deadline"}:task:${task.id}:${task.dueDate.toISOString().slice(0, 10)}`,
      });
      created += 1;
    }
    const openDemands = await db.select().from(demands).where(and(eq(demands.status, "EM_ANDAMENTO"))).limit(500);
    for (const demand of openDemands) {
      if (!demand.dueDate || demand.dueDate > until) continue;
      const overdue = demand.dueDate < now;
      await createNotification({
        type: overdue ? "DEMAND_OVERDUE" : "DEMAND_DEADLINE",
        title: overdue ? `Demanda atrasada: ${demand.title}` : `Prazo próximo: ${demand.title}`,
        entityType: "demand", entityId: demand.id, link: `/demands/${demand.id}`,
        dedupeKey: `${overdue ? "overdue" : "deadline"}:demand:${demand.id}:${demand.dueDate.toISOString().slice(0, 10)}`,
      });
      created += 1;
    }
  }
  return created;
}
