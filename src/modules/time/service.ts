import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { projects, tasks, timeEntries, timeTimers } from "@/lib/db/schema";
import { timeEntryFormSchema, type TimeEntryFormValues } from "@/lib/validations/workhub2";

function minutesBetween(start: Date, end: Date) {
  return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
}

export async function getRunningTimer() {
  const [row] = await db.select().from(timeTimers).where(eq(timeTimers.status, "RUNNING")).orderBy(desc(timeTimers.startedAt)).limit(1);
  return row ?? null;
}

export async function listTimers(limit = 30) {
  return db.select().from(timeTimers).orderBy(desc(timeTimers.updatedAt)).limit(limit);
}

export async function startTimer(input: { taskId?: string; projectId?: string; description?: string }) {
  const running = await getRunningTimer();
  if (running) throw new Error("Já existe um cronômetro em execução. Pause ou finalize-o primeiro.");
  const id = crypto.randomUUID();
  await db.insert(timeTimers).values({
    id,
    taskId: input.taskId || null,
    projectId: input.projectId || null,
    description: input.description || null,
    status: "RUNNING",
    startedAt: new Date(),
    accumulatedMinutes: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return id;
}

export async function pauseTimer(id: string) {
  const [timer] = await db.select().from(timeTimers).where(eq(timeTimers.id, id)).limit(1);
  if (!timer || timer.status !== "RUNNING") throw new Error("Cronômetro não está em execução");
  const now = new Date();
  await db.update(timeTimers).set({
    status: "PAUSED",
    pausedAt: now,
    accumulatedMinutes: timer.accumulatedMinutes + minutesBetween(timer.startedAt, now),
    updatedAt: now,
  }).where(eq(timeTimers.id, id));
}

export async function resumeTimer(id: string) {
  const [timer] = await db.select().from(timeTimers).where(eq(timeTimers.id, id)).limit(1);
  if (!timer || timer.status !== "PAUSED") throw new Error("Cronômetro não está pausado");
  const now = new Date();
  await db.update(timeTimers).set({
    status: "RUNNING",
    pausedAt: null,
    startedAt: new Date(now.getTime() - timer.accumulatedMinutes * 60_000),
    updatedAt: now,
  }).where(eq(timeTimers.id, id));
}

export async function stopTimer(id: string) {
  const [timer] = await db.select().from(timeTimers).where(eq(timeTimers.id, id)).limit(1);
  if (!timer || timer.status === "STOPPED") throw new Error("Cronômetro já foi finalizado");
  const now = new Date();
  const duration = timer.accumulatedMinutes + (timer.status === "RUNNING" ? minutesBetween(timer.startedAt, now) : 0);
  await db.insert(timeEntries).values({
    id: crypto.randomUUID(),
    taskId: timer.taskId,
    projectId: timer.projectId,
    description: timer.description,
    startedAt: new Date(now.getTime() - duration * 60_000),
    endedAt: now,
    durationMinutes: Math.max(1, duration),
    source: "TIMER",
    timerId: timer.id,
    createdAt: now,
  });
  await db.update(timeTimers).set({ status: "STOPPED", pausedAt: now, accumulatedMinutes: Math.max(1, duration), updatedAt: now }).where(eq(timeTimers.id, id));
}

export async function addManualEntry(input: TimeEntryFormValues) {
  const data = timeEntryFormSchema.parse(input);
  const startedAt = new Date(`${data.date}T${data.startTime}:00`);
  const endedAt = new Date(`${data.date}T${data.endTime}:00`);
  if (endedAt <= startedAt) throw new Error("O horário final deve ser posterior ao inicial");
  const duration = minutesBetween(startedAt, endedAt);
  const id = crypto.randomUUID();
  await db.insert(timeEntries).values({
    id,
    taskId: data.taskId || null,
    projectId: data.projectId || null,
    demandId: data.demandId || null,
    description: data.description || null,
    startedAt,
    endedAt,
    durationMinutes: duration,
    source: "MANUAL",
    createdAt: new Date(),
  });
  return id;
}

export async function listTimeEntries(filters?: { taskId?: string; projectId?: string; from?: Date; to?: Date; limit?: number }) {
  const conditions = [];
  if (filters?.taskId) conditions.push(eq(timeEntries.taskId, filters.taskId));
  if (filters?.projectId) conditions.push(eq(timeEntries.projectId, filters.projectId));
  if (filters?.from) conditions.push(gte(timeEntries.startedAt, filters.from));
  if (filters?.to) conditions.push(lte(timeEntries.startedAt, filters.to));
  const rows = await db.select({ entry: timeEntries, task: tasks, project: projects })
    .from(timeEntries)
    .leftJoin(tasks, eq(timeEntries.taskId, tasks.id))
    .leftJoin(projects, eq(timeEntries.projectId, projects.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(timeEntries.startedAt))
    .limit(filters?.limit ?? 200);
  return rows;
}

export async function getTimeSummary(filters?: { from?: Date; to?: Date }) {
  const conditions = [];
  if (filters?.from) conditions.push(gte(timeEntries.startedAt, filters.from));
  if (filters?.to) conditions.push(lte(timeEntries.startedAt, filters.to));
  const [row] = await db.select({
    totalMinutes: sql<number>`coalesce(sum(${timeEntries.durationMinutes}), 0)`,
    count: sql<number>`count(*)`,
  }).from(timeEntries).where(conditions.length ? and(...conditions) : undefined);
  return row ?? { totalMinutes: 0, count: 0 };
}

export type PomodoroInput = {
  minutes: number;
  projectId?: string;
  taskId?: string;
  description?: string;
};

/** Registra uma sessão de foco do Pomodoro como apontamento de tempo. */
export async function recordPomodoroSession(input: PomodoroInput) {
  const minutes = Math.max(1, Math.min(180, Math.round(input.minutes)));
  const now = new Date();
  const id = crypto.randomUUID();
  await db.insert(timeEntries).values({
    id,
    taskId: input.taskId || null,
    projectId: input.projectId || null,
    demandId: null,
    description: input.description?.trim() || "Sessão Pomodoro",
    startedAt: new Date(now.getTime() - minutes * 60_000),
    endedAt: now,
    durationMinutes: minutes,
    source: "POMODORO",
    timerId: null,
    createdAt: now,
  });
  return id;
}

export async function getPomodoroStats(filters?: { from?: Date; to?: Date }) {
  const conditions = [eq(timeEntries.source, "POMODORO")];
  if (filters?.from) conditions.push(gte(timeEntries.startedAt, filters.from));
  if (filters?.to) conditions.push(lte(timeEntries.startedAt, filters.to));
  const [row] = await db.select({
    total: sql<number>`count(*)`,
    minutes: sql<number>`coalesce(sum(${timeEntries.durationMinutes}), 0)`,
  }).from(timeEntries).where(and(...conditions));
  return { total: Number(row?.total ?? 0), minutes: Number(row?.minutes ?? 0) };
}

export async function deleteTimeEntry(id: string) {
  await db.delete(timeEntries).where(eq(timeEntries.id, id));
}
