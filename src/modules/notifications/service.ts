import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, notificationDeliveries, notifications, tasks } from "@/lib/db/schema";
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
  try {
    await dispatchNotification(id);
  } catch (error) {
    console.warn("[notifications] delivery dispatch failed", error instanceof Error ? error.message : String(error));
  }
  return id;
}

type Channel = "EMAIL" | "PUSH" | "WEBHOOK";

async function recordDelivery(input: {
  notificationId: string;
  channel: Channel;
  target: string | null;
  status: "SENT" | "FAILED" | "SKIPPED";
  error?: string | null;
}) {
  await db.insert(notificationDeliveries).values({
    id: crypto.randomUUID(),
    notificationId: input.notificationId,
    channel: input.channel,
    target: input.target,
    status: input.status,
    attempts: input.status === "SKIPPED" ? 0 : 1,
    error: input.error ?? null,
    attemptedAt: new Date(),
    createdAt: new Date(),
  });
}

async function postJson(url: string, payload: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
}

/** Envia uma notificação pelos canais habilitados e registra o histórico de entrega. */
export async function dispatchNotification(notificationId: string) {
  const [notification] = await db.select().from(notifications).where(eq(notifications.id, notificationId)).limit(1);
  if (!notification) return [];
  const prefs = await getNotificationPreferences();
  const payload = {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    link: notification.link,
    createdAt: notification.createdAt,
  };
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const results: Array<{ channel: Channel; status: string; error?: string | null }> = [];

  if (prefs.emailEnabled) {
    const target = prefs.emailTo || null;
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.NOTIFICATIONS_FROM_EMAIL;
    if (!target || !apiKey || !from) {
      const error = !target ? "E-mail de destino não configurado" : !apiKey ? "RESEND_API_KEY não configurada" : "NOTIFICATIONS_FROM_EMAIL não configurado";
      await recordDelivery({ notificationId, channel: "EMAIL", target, status: "SKIPPED", error });
      results.push({ channel: "EMAIL", status: "SKIPPED", error });
    } else {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from,
            to: [target],
            subject: `[WorkHub] ${notification.title}`,
            html: `<h2>${escapeHtml(notification.title)}</h2><p>${escapeHtml(notification.message ?? "")}</p>${notification.link ? `<p><a href="${escapeHtml(appUrl + notification.link)}">Abrir no WorkHub</a></p>` : ""}`,
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await recordDelivery({ notificationId, channel: "EMAIL", target, status: "SENT" });
        results.push({ channel: "EMAIL", status: "SENT" });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await recordDelivery({ notificationId, channel: "EMAIL", target, status: "FAILED", error: message });
        results.push({ channel: "EMAIL", status: "FAILED", error: message });
      }
    }
  }

  if (prefs.webhookEnabled) {
    const target = prefs.webhookUrl || null;
    if (!target) {
      await recordDelivery({ notificationId, channel: "WEBHOOK", target, status: "SKIPPED", error: "URL do webhook não configurada" });
      results.push({ channel: "WEBHOOK", status: "SKIPPED" });
    } else {
      try {
        await postJson(target, payload);
        await recordDelivery({ notificationId, channel: "WEBHOOK", target, status: "SENT" });
        results.push({ channel: "WEBHOOK", status: "SENT" });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await recordDelivery({ notificationId, channel: "WEBHOOK", target, status: "FAILED", error: message });
        results.push({ channel: "WEBHOOK", status: "FAILED", error: message });
      }
    }
  }

  if (prefs.pushEnabled) {
    const target = process.env.PUSH_WEBHOOK_URL ?? null;
    if (!target) {
      await recordDelivery({ notificationId, channel: "PUSH", target, status: "SKIPPED", error: "PUSH_WEBHOOK_URL não configurada" });
      results.push({ channel: "PUSH", status: "SKIPPED" });
    } else {
      try {
        await postJson(target, payload);
        await recordDelivery({ notificationId, channel: "PUSH", target, status: "SENT" });
        results.push({ channel: "PUSH", status: "SENT" });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        await recordDelivery({ notificationId, channel: "PUSH", target, status: "FAILED", error: message });
        results.push({ channel: "PUSH", status: "FAILED", error: message });
      }
    }
  }

  return results;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);
}

export async function listNotificationDeliveries(limit = 50) {
  return db.select({ delivery: notificationDeliveries, notificationTitle: notifications.title, notificationType: notifications.type })
    .from(notificationDeliveries)
    .leftJoin(notifications, eq(notificationDeliveries.notificationId, notifications.id))
    .orderBy(desc(notificationDeliveries.createdAt))
    .limit(limit);
}

export async function retryNotificationDelivery(id: string) {
  const [row] = await db.select().from(notificationDeliveries).where(eq(notificationDeliveries.id, id)).limit(1);
  if (!row) throw new Error("Entrega não encontrada");
  await dispatchNotification(row.notificationId);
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
