import { and, asc, desc, eq, lte } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { taskOccurrences, taskRecurrences, tasks } from "@/lib/db/schema";
import { recurrenceFormSchema, type RecurrenceFormValues } from "@/lib/validations/workhub2";
import { createTask } from "@/modules/tasks/service";

function parseList(value: string | undefined): number[] {
  if (!value) return [];
  return value.split(",").map((v) => Number(v.trim())).filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
}

export async function getRecurrenceForTask(taskId: string) {
  const [row] = await db.select().from(taskRecurrences).where(eq(taskRecurrences.taskId, taskId)).limit(1);
  return row ?? null;
}

export async function listOccurrences(taskId: string) {
  const [rule] = await db.select().from(taskRecurrences).where(eq(taskRecurrences.taskId, taskId)).limit(1);
  if (!rule) return [];
  const rows = await db.select({ occurrence: taskOccurrences, generatedTask: tasks })
    .from(taskOccurrences)
    .innerJoin(tasks, eq(taskOccurrences.taskId, tasks.id))
    .where(eq(taskOccurrences.recurrenceId, rule.id))
    .orderBy(desc(taskOccurrences.occurrenceDate))
    .limit(50);
  return rows;
}

export async function saveRecurrence(input: RecurrenceFormValues) {
  const data = recurrenceFormSchema.parse(input);
  const existing = await getRecurrenceForTask(data.taskId);
  const id = existing?.id ?? crypto.randomUUID();
  const startDate = new Date(`${data.startDate}T00:00:00`);
  const endDate = data.endDate ? new Date(`${data.endDate}T00:00:00`) : null;
  const values = {
    taskId: data.taskId,
    frequency: data.frequency,
    intervalCount: data.intervalCount,
    weekdays: parseList(data.weekdays),
    monthDay: data.monthDay ? Number(data.monthDay) : null,
    customDays: parseList(data.customDays),
    startDate,
    endDate,
    nextRunDate: existing?.nextRunDate ?? startDate,
    active: data.active,
    updatedAt: new Date(),
  };
  if (existing) await db.update(taskRecurrences).set(values).where(eq(taskRecurrences.id, id));
  else await db.insert(taskRecurrences).values({ ...values, id, createdAt: new Date(), lastGeneratedDate: null });
  return id;
}

export async function deleteRecurrence(taskId: string) {
  await db.delete(taskRecurrences).where(eq(taskRecurrences.taskId, taskId));
}

function nextDate(from: Date, rule: typeof taskRecurrences.$inferSelect): Date | null {
  const result = new Date(from.getTime());
  if (rule.frequency === "DAILY") result.setDate(result.getDate() + rule.intervalCount);
  else if (rule.frequency === "WEEKLY") {
    const days = rule.weekdays.length ? [...rule.weekdays].sort() : [result.getDay()];
    const current = result.getDay();
    const next = days.find((d) => d > current) ?? days[0];
    let delta = (next - current + 7) % 7;
    if (delta === 0) delta = 7;
    result.setDate(result.getDate() + delta);
  } else if (rule.frequency === "MONTHLY") result.setMonth(result.getMonth() + rule.intervalCount);
  else {
    const days = rule.customDays.length ? [...rule.customDays].sort((a, b) => a - b) : [30];
    const currentDay = result.getDate();
    const next = days.find((d) => d > currentDay);
    if (next) result.setDate(next);
    else { result.setMonth(result.getMonth() + 1); result.setDate(days[0]); }
  }
  if (rule.endDate && result.getTime() > rule.endDate.getTime()) return null;
  return result;
}

/** Gera no máximo `maxPerRule` ocorrências por regra, sem duplicar datas. */
export async function generateDueOccurrences(maxPerRule = 10, now = new Date()) {
  const dueRules = await db.select().from(taskRecurrences).where(and(eq(taskRecurrences.active, true), lte(taskRecurrences.nextRunDate, now))).orderBy(asc(taskRecurrences.nextRunDate)).limit(200);
  let generated = 0;
  for (const rule of dueRules) {
    if (!rule.nextRunDate) continue;
    let cursor = new Date(rule.nextRunDate.getTime());
    let count = 0;
    while (cursor.getTime() <= now.getTime() && count < maxPerRule) {
      const existing = await db.select({ id: taskOccurrences.id }).from(taskOccurrences).where(and(eq(taskOccurrences.recurrenceId, rule.id), eq(taskOccurrences.occurrenceDate, cursor))).limit(1);
      if (existing.length === 0) {
        const [template] = await db.select().from(tasks).where(eq(tasks.id, rule.taskId)).limit(1);
        if (template) {
          const occurrenceId = await createTask({
            title: template.title,
            description: template.description ?? "",
            categoryId: template.categoryId ?? "",
            type: template.type,
            projectId: template.projectId ?? "",
            demandId: template.demandId ?? "",
            milestoneId: template.milestoneId ?? "",
            assigneeId: template.assigneeId ?? "",
            parentTaskId: template.parentTaskId ?? "",
            priority: template.priority,
            status: "A_FAZER",
            startDate: cursor.toISOString().slice(0, 10),
            dueDate: cursor.toISOString().slice(0, 10),
            dueTime: template.dueTime ?? "",
            estimatedMinutes: template.estimatedMinutes ?? 0,
            notes: template.notes ?? "",
          });
          await db.insert(taskOccurrences).values({ id: crypto.randomUUID(), recurrenceId: rule.id, taskId: occurrenceId, occurrenceDate: cursor, createdAt: new Date() });
          generated += 1;
          count += 1;
        }
      }
      const following = nextDate(cursor, rule);
      if (!following) { cursor = new Date(now.getTime() + 86_400_000); break; }
      cursor = following;
    }
    await db.update(taskRecurrences).set({ nextRunDate: cursor.getTime() > now.getTime() ? cursor : new Date(now.getTime() + 86_400_000), lastGeneratedDate: new Date(), updatedAt: new Date() }).where(eq(taskRecurrences.id, rule.id));
  }
  return generated;
}
