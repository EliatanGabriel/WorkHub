import { and, asc, desc, eq, like, or, sql, ne } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { categories, projects, taskChecklists, tasks } from "@/lib/db/schema";
import { parseDateInput } from "@/lib/dates";
import { taskFormSchema, type TaskFormValues } from "@/lib/validations/organization";

export type TaskFilters = { status?: string; priority?: string; type?: string; categoryId?: string; projectId?: string; q?: string; view?: "today" | "upcoming" | "overdue" | "completed" | "all"; sort?: "due_asc" | "due_desc" | "priority_desc" | "created_desc"; dueFrom?: Date; dueTo?: Date };

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function endOfDay(d: Date) { const x = new Date(d); x.setHours(23,59,59,999); return x; }

export async function listTasks(filters?: TaskFilters) {
  const cond: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (filters?.status) cond.push(eq(tasks.status, filters.status as any)); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (filters?.priority) cond.push(eq(tasks.priority, filters.priority as any)); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (filters?.type) cond.push(eq(tasks.type, filters.type as any)); // eslint-disable-line @typescript-eslint/no-explicit-any
  if (filters?.categoryId) cond.push(eq(tasks.categoryId, filters.categoryId));
  if (filters?.projectId) cond.push(eq(tasks.projectId, filters.projectId));
  if (filters?.q) cond.push(or(like(tasks.title, `%${filters.q}%`), like(tasks.description, `%${filters.q}%`)));
  if (filters?.dueFrom) cond.push(sql`${tasks.dueDate} >= ${filters.dueFrom.getTime()}`);
  if (filters?.dueTo) cond.push(sql`${tasks.dueDate} <= ${filters.dueTo.getTime()}`);
  const now = new Date();
  if (filters?.view === "today") cond.push(and(sql`${tasks.dueDate} >= ${startOfDay(now).getTime()}`, sql`${tasks.dueDate} <= ${endOfDay(now).getTime()}`));
  if (filters?.view === "upcoming") cond.push(and(sql`${tasks.dueDate} >= ${now.getTime()}`, ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA")));
  if (filters?.view === "overdue") cond.push(and(sql`${tasks.dueDate} < ${startOfDay(now).getTime()}`, ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA")));
  if (filters?.view === "completed") cond.push(eq(tasks.status, "CONCLUIDA"));
  const where = cond.length ? and(...cond) : undefined;
  const order = filters?.sort === "due_desc" ? [desc(tasks.dueDate), desc(tasks.createdAt)]
    : filters?.sort === "priority_desc" ? [sql`case ${tasks.priority} when 'CRITICA' then 4 when 'ALTA' then 3 when 'MEDIA' then 2 else 1 end desc`, desc(tasks.createdAt)]
    : filters?.sort === "created_desc" ? [desc(tasks.createdAt)]
    : [asc(tasks.dueDate), desc(tasks.createdAt)];
  return db.select({ task: tasks, project: projects, category: categories }).from(tasks)
    .leftJoin(projects, eq(tasks.projectId, projects.id))
    .leftJoin(categories, eq(tasks.categoryId, categories.id))
    .where(where).orderBy(...order);
}

export async function getTaskById(id: string) {
  const [row] = await db.select({ task: tasks, project: projects, category: categories }).from(tasks)
    .leftJoin(projects, eq(tasks.projectId, projects.id)).leftJoin(categories, eq(tasks.categoryId, categories.id))
    .where(eq(tasks.id, id)).limit(1);
  if (!row) return null;
  const checklists = await db.select().from(taskChecklists).where(eq(taskChecklists.taskId, id)).orderBy(taskChecklists.position);
  return { ...row, checklists };
}

export async function createTask(input: TaskFormValues) {
  const data = taskFormSchema.parse(input);
  const now = new Date(); const id = crypto.randomUUID();
  await db.insert(tasks).values({
    id, title: data.title, description: data.description || null, categoryId: data.categoryId || null, type: data.type, projectId: data.projectId || null,
    priority: data.priority, status: data.status, startDate: parseDateInput(data.startDate), dueDate: parseDateInput(data.dueDate), dueTime: data.dueTime || null,
    estimatedMinutes: data.estimatedMinutes === "" || data.estimatedMinutes === undefined ? null : Number(data.estimatedMinutes), notes: data.notes || null,
    completedAt: data.status === "CONCLUIDA" ? now : null, createdAt: now, updatedAt: now,
  });
  return id;
}

export async function updateTask(id: string, input: TaskFormValues) {
  const data = taskFormSchema.parse(input);
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!existing) throw new Error("Tarefa não encontrada");
  const now = new Date();
  await db.update(tasks).set({
    title: data.title, description: data.description || null, categoryId: data.categoryId || null, type: data.type, projectId: data.projectId || null,
    priority: data.priority, status: data.status, startDate: parseDateInput(data.startDate), dueDate: parseDateInput(data.dueDate), dueTime: data.dueTime || null,
    estimatedMinutes: data.estimatedMinutes === "" || data.estimatedMinutes === undefined ? null : Number(data.estimatedMinutes), notes: data.notes || null,
    completedAt: data.status === "CONCLUIDA" ? (existing.completedAt ?? now) : null, updatedAt: now,
  }).where(eq(tasks.id, id));
}

export async function setTaskStatus(id: string, status: "A_FAZER" | "EM_ANDAMENTO" | "CONCLUIDA" | "CANCELADA") {
  const now = new Date();
  await db.update(tasks).set({ status, completedAt: status === "CONCLUIDA" ? now : null, updatedAt: now }).where(eq(tasks.id, id));
}

export async function deleteTask(id: string) { await db.delete(tasks).where(eq(tasks.id, id)); }

export async function addTaskChecklist(taskId: string, title: string) {
  await db.transaction(async (tx) => {
    const [row] = await tx.select({ max: sql<number>`coalesce(max(${taskChecklists.position}), -1)` }).from(taskChecklists).where(eq(taskChecklists.taskId, taskId));
    await tx.insert(taskChecklists).values({ id: crypto.randomUUID(), taskId, title, done: false, position: Number(row?.max ?? -1) + 1, createdAt: new Date(), updatedAt: new Date() });
  });
}
export async function toggleTaskChecklist(taskId: string, id: string, done: boolean) {
  const updated = await db.update(taskChecklists).set({ done, updatedAt: new Date() })
    .where(and(eq(taskChecklists.id, id), eq(taskChecklists.taskId, taskId)))
    .returning({ id: taskChecklists.id });
  if (!updated.length) throw new Error("Item de checklist não encontrado para esta tarefa");
}
export async function deleteTaskChecklist(taskId: string, id: string) {
  const deleted = await db.delete(taskChecklists)
    .where(and(eq(taskChecklists.id, id), eq(taskChecklists.taskId, taskId)))
    .returning({ id: taskChecklists.id });
  if (!deleted.length) throw new Error("Item de checklist não encontrado para esta tarefa");
}

export async function getTaskSummary() {
  const now = new Date(); const todayStart = startOfDay(now).getTime();
  const rows = await db.select().from(tasks);
  const pending = rows.filter((t) => t.status === "A_FAZER" || t.status === "EM_ANDAMENTO").length;
  const completed = rows.filter((t) => t.status === "CONCLUIDA").length;
  const overdue = rows.filter((t) => t.dueDate && t.dueDate.getTime() < todayStart && t.status !== "CONCLUIDA" && t.status !== "CANCELADA").length;
  return { pending, completed, overdue, total: rows.length };
}
