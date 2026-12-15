import { and, asc, desc, eq, isNull, like, ne, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/sqlite-core";
import { db } from "@/lib/db/client";
import {
  categories,
  demands,
  milestones,
  projects,
  taskChecklists,
  taskDependencies,
  tasks,
  workflowStages,
  users,
  type TaskPriority,
  type TaskStatus,
  type TaskType,
} from "@/lib/db/schema";
import { z } from "zod";
import { parseDateInput } from "@/lib/dates";
import { taskDependencyFormSchema, taskFormSchema, type TaskDependencyFormValues } from "@/lib/validations/organization";

type TaskInput = z.input<typeof taskFormSchema>;

const assigneeUser = alias(users, "task_assignee");
const dependencyFromTask = alias(tasks, "dependency_from_task");
const dependencyToTask = alias(tasks, "dependency_to_task");

export type TaskFilters = {
  status?: string;
  priority?: string;
  type?: string;
  categoryId?: string;
  projectId?: string;
  demandId?: string;
  milestoneId?: string;
  assigneeId?: string;
  parentTaskId?: string | null;
  q?: string;
  view?: "today" | "upcoming" | "overdue" | "completed" | "all";
  sort?: "due_asc" | "due_desc" | "priority_desc" | "created_desc";
  dueFrom?: Date;
  dueTo?: Date;
};

type TaskParentRow = { id: string; parentTaskId: string | null };

export type TaskJoinRow = {
  task: typeof tasks.$inferSelect;
  project: { id: string; name: string } | null;
  category: { id: string; name: string; color: string } | null;
  assignee: { id: string; name: string; email: string } | null;
  milestone: { id: string; name: string; kind: string; status: string } | null;
  demand: { id: string; title: string } | null;
};

function startOfDay(d: Date) { const x = new Date(d); x.setHours(0,0,0,0); return x; }
function endOfDay(d: Date) { const x = new Date(d); x.setHours(23,59,59,999); return x; }

function applyTaskJoins(query: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
  return query
    .leftJoin(projects, eq(tasks.projectId, projects.id))
    .leftJoin(categories, eq(tasks.categoryId, categories.id))
    .leftJoin(assigneeUser, eq(tasks.assigneeId, assigneeUser.id))
    .leftJoin(milestones, eq(tasks.milestoneId, milestones.id))
    .leftJoin(demands, eq(tasks.demandId, demands.id));
}

function taskJoinFields() {
  return {
    project: { id: projects.id, name: projects.name },
    category: { id: categories.id, name: categories.name, color: categories.color },
    assignee: { id: assigneeUser.id, name: assigneeUser.name, email: assigneeUser.email },
    milestone: { id: milestones.id, name: milestones.name, kind: milestones.kind, status: milestones.status },
    demand: { id: demands.id, title: demands.title },
  };
}

export async function listTasks(filters?: TaskFilters): Promise<TaskJoinRow[]> {
  const cond: SQL[] = [];
  if (filters?.status) cond.push(eq(tasks.status, filters.status as TaskStatus));
  if (filters?.priority) cond.push(eq(tasks.priority, filters.priority as TaskPriority));
  if (filters?.type) cond.push(eq(tasks.type, filters.type as TaskType));
  if (filters?.categoryId) cond.push(eq(tasks.categoryId, filters.categoryId));
  if (filters?.projectId) cond.push(eq(tasks.projectId, filters.projectId));
  if (filters?.demandId) cond.push(eq(tasks.demandId, filters.demandId));
  if (filters?.milestoneId) cond.push(eq(tasks.milestoneId, filters.milestoneId));
  if (filters?.assigneeId) cond.push(eq(tasks.assigneeId, filters.assigneeId));
  if (filters?.parentTaskId === "__root__" || filters?.parentTaskId === null) cond.push(isNull(tasks.parentTaskId));
  else if (filters?.parentTaskId) cond.push(eq(tasks.parentTaskId, filters.parentTaskId));
  if (filters?.q) cond.push(or(like(tasks.title, `%${filters.q}%`), like(tasks.description, `%${filters.q}%`))!);
  if (filters?.dueFrom) cond.push(sql`${tasks.dueDate} >= ${filters.dueFrom.getTime()}`);
  if (filters?.dueTo) cond.push(sql`${tasks.dueDate} <= ${filters.dueTo.getTime()}`);
  const now = new Date();
  if (filters?.view === "today") cond.push(and(sql`${tasks.dueDate} >= ${startOfDay(now).getTime()}`, sql`${tasks.dueDate} <= ${endOfDay(now).getTime()}`)!);
  if (filters?.view === "upcoming") cond.push(and(sql`${tasks.dueDate} >= ${now.getTime()}`, ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA"))!);
  if (filters?.view === "overdue") cond.push(and(sql`${tasks.dueDate} < ${startOfDay(now).getTime()}`, ne(tasks.status, "CONCLUIDA"), ne(tasks.status, "CANCELADA"))!);
  if (filters?.view === "completed") cond.push(eq(tasks.status, "CONCLUIDA"));
  const where = cond.length ? and(...cond) : undefined;
  const order = filters?.sort === "due_desc" ? [desc(tasks.dueDate), desc(tasks.createdAt)]
    : filters?.sort === "priority_desc" ? [sql`case ${tasks.priority} when 'CRITICA' then 4 when 'ALTA' then 3 when 'MEDIA' then 2 else 1 end desc`, desc(tasks.createdAt)]
    : filters?.sort === "created_desc" ? [desc(tasks.createdAt)]
    : [asc(tasks.dueDate), desc(tasks.createdAt)];
  return applyTaskJoins(db.select({ task: tasks, ...taskJoinFields() }).from(tasks))
    .where(where).orderBy(...order);
}

export async function listTaskChecklistProgress() {
  return db.select({
    taskId: taskChecklists.taskId,
    total: sql<number>`count(*)`,
    done: sql<number>`coalesce(sum(case when ${taskChecklists.done} = 1 then 1 else 0 end), 0)`,
  }).from(taskChecklists).groupBy(taskChecklists.taskId);
}

export async function getTaskById(id: string): Promise<(TaskJoinRow & { checklists: (typeof taskChecklists.$inferSelect)[]; subtasks: TaskJoinRow[] }) | null> {
  const [row] = await applyTaskJoins(db.select({ task: tasks, ...taskJoinFields() }).from(tasks))
    .where(eq(tasks.id, id)).limit(1);
  if (!row) return null;
  const checklists = await db.select().from(taskChecklists).where(eq(taskChecklists.taskId, id)).orderBy(taskChecklists.position);
  const subtasks = await applyTaskJoins(db.select({ task: tasks, ...taskJoinFields() }).from(tasks))
    .where(eq(tasks.parentTaskId, id)).orderBy(asc(tasks.createdAt));
  return { ...row, checklists, subtasks };
}

export function wouldCreateSubtaskCycle(rows: TaskParentRow[], parentTaskId: string, taskId?: string) {
  if (taskId && parentTaskId === taskId) return true;
  const byId = new Map(rows.map((row) => [row.id, row.parentTaskId]));
  let current: string | null = parentTaskId;
  const seen = new Set<string>();
  while (current) {
    if (taskId && current === taskId) return true;
    if (seen.has(current)) return true;
    seen.add(current);
    current = byId.get(current) ?? null;
  }
  return false;
}

async function assertValidParent(parentTaskId: string | null, taskId?: string) {
  if (!parentTaskId) return;
  const rows = await db.select({ id: tasks.id, parentTaskId: tasks.parentTaskId }).from(tasks);
  if (!rows.some((row) => row.id === parentTaskId)) throw new Error("Tarefa pai não encontrada");
  if (wouldCreateSubtaskCycle(rows, parentTaskId, taskId)) throw new Error("A subtarefa criaria um ciclo de hierarquia");
}

export async function createTask(input: TaskInput) {
  const data = taskFormSchema.parse(input);
  await assertValidParent(data.parentTaskId || null);
  const now = new Date(); const id = crypto.randomUUID();
  await db.insert(tasks).values({
    id, title: data.title, description: data.description || null, categoryId: data.categoryId || null, type: data.type, projectId: data.projectId || null,
    demandId: data.demandId || null, milestoneId: data.milestoneId || null, assigneeId: data.assigneeId || null, parentTaskId: data.parentTaskId || null,
    priority: data.priority, status: data.status, startDate: parseDateInput(data.startDate), dueDate: parseDateInput(data.dueDate), dueTime: data.dueTime || null,
    estimatedMinutes: data.estimatedMinutes === "" || data.estimatedMinutes === undefined ? null : Number(data.estimatedMinutes), notes: data.notes || null,
    completedAt: data.status === "CONCLUIDA" ? now : null, createdAt: now, updatedAt: now,
  });
  return id;
}

export async function updateTask(id: string, input: TaskInput) {
  const data = taskFormSchema.parse(input);
  const [existing] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!existing) throw new Error("Tarefa não encontrada");
  await assertValidParent(data.parentTaskId || null, id);
  const now = new Date();
  await db.update(tasks).set({
    title: data.title, description: data.description || null, categoryId: data.categoryId || null, type: data.type, projectId: data.projectId || null,
    demandId: data.demandId || null, milestoneId: data.milestoneId || null, assigneeId: data.assigneeId || null, parentTaskId: data.parentTaskId || null,
    priority: data.priority, status: data.status, startDate: parseDateInput(data.startDate), dueDate: parseDateInput(data.dueDate), dueTime: data.dueTime || null,
    estimatedMinutes: data.estimatedMinutes === "" || data.estimatedMinutes === undefined ? null : Number(data.estimatedMinutes), notes: data.notes || null,
    completedAt: data.status === "CONCLUIDA" ? (existing.completedAt ?? now) : null, updatedAt: now,
  }).where(eq(tasks.id, id));
}

export async function setTaskStatus(id: string, status: TaskStatus) {
  const now = new Date();
  await db.update(tasks).set({ status, completedAt: status === "CONCLUIDA" ? now : null, updatedAt: now }).where(eq(tasks.id, id));
}

export async function deleteTask(id: string) {
  const { deleteAttachmentsForEntity } = await import("@/modules/attachments/service");
  await deleteAttachmentsForEntity("task", id);
  await db.delete(tasks).where(eq(tasks.id, id));
}

export type TaskDependencyEdge = { fromTaskId: string; toTaskId: string };

export function hasDependencyPath(edges: TaskDependencyEdge[], fromTaskId: string, targetTaskId: string) {
  const adjacency = new Map<string, string[]>();
  for (const edge of edges) {
    const list = adjacency.get(edge.fromTaskId) ?? [];
    if (!list.includes(edge.toTaskId)) list.push(edge.toTaskId);
    adjacency.set(edge.fromTaskId, list);
  }
  const stack = [fromTaskId];
  const seen = new Set<string>();
  while (stack.length) {
    const current = stack.pop()!;
    if (current === targetTaskId) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    stack.push(...(adjacency.get(current) ?? []));
  }
  return false;
}

export function wouldCreateCycle(edges: TaskDependencyEdge[], fromTaskId: string, toTaskId: string) {
  if (fromTaskId === toTaskId) return true;
  return hasDependencyPath(edges, toTaskId, fromTaskId);
}

export const detectDependencyCycle = wouldCreateCycle;

export async function listTaskDependencies(filters?: { taskId?: string; fromTaskId?: string; toTaskId?: string }) {
  const cond: SQL[] = [];
  if (filters?.taskId) cond.push(or(eq(taskDependencies.fromTaskId, filters.taskId), eq(taskDependencies.toTaskId, filters.taskId))!);
  if (filters?.fromTaskId) cond.push(eq(taskDependencies.fromTaskId, filters.fromTaskId));
  if (filters?.toTaskId) cond.push(eq(taskDependencies.toTaskId, filters.toTaskId));
  const where = cond.length ? and(...cond) : undefined;
  return db.select({
    dependency: taskDependencies,
    fromTask: { id: dependencyFromTask.id, title: dependencyFromTask.title, status: dependencyFromTask.status },
    toTask: { id: dependencyToTask.id, title: dependencyToTask.title, status: dependencyToTask.status },
  }).from(taskDependencies)
    .leftJoin(dependencyFromTask, eq(taskDependencies.fromTaskId, dependencyFromTask.id))
    .leftJoin(dependencyToTask, eq(taskDependencies.toTaskId, dependencyToTask.id))
    .where(where).orderBy(desc(taskDependencies.createdAt));
}

export async function createTaskDependency(input: TaskDependencyFormValues) {
  const data = taskDependencyFormSchema.parse(input);
  const rows = await db.select({ id: tasks.id }).from(tasks).where(or(eq(tasks.id, data.fromTaskId), eq(tasks.id, data.toTaskId)));
  const ids = new Set(rows.map((row) => row.id));
  if (!ids.has(data.fromTaskId) || !ids.has(data.toTaskId)) throw new Error("Tarefa de dependência não encontrada");
  if (data.fromTaskId === data.toTaskId) throw new Error("Uma tarefa não pode depender de si mesma");
  const edges = await db.select({ fromTaskId: taskDependencies.fromTaskId, toTaskId: taskDependencies.toTaskId }).from(taskDependencies);
  if (edges.some((edge) => edge.fromTaskId === data.fromTaskId && edge.toTaskId === data.toTaskId)) {
    throw new Error("Essa dependência já existe");
  }
  if (wouldCreateCycle(edges, data.fromTaskId, data.toTaskId)) throw new Error("Dependência criaria um ciclo");
  const id = crypto.randomUUID();
  await db.insert(taskDependencies).values({
    id,
    fromTaskId: data.fromTaskId,
    toTaskId: data.toTaskId,
    type: data.type,
    lagDays: data.lagDays,
    createdAt: new Date(),
  });
  return id;
}

export async function deleteTaskDependency(id: string) {
  const deleted = await db.delete(taskDependencies).where(eq(taskDependencies.id, id)).returning({ id: taskDependencies.id });
  if (!deleted.length) throw new Error("Dependência não encontrada");
}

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

/** Atribui etapa de workflow à tarefa, sincronizando o status (regra documentada na Etapa 4). */
export async function setTaskWorkflowStage(id: string, stageId: string | null): Promise<void> {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  if (!task) throw new Error("Tarefa não encontrada");
  if (!stageId) {
    await db.update(tasks).set({ workflowStageId: null, updatedAt: new Date() }).where(eq(tasks.id, id));
    return;
  }
  const [stage] = await db.select().from(workflowStages).where(eq(workflowStages.id, stageId)).limit(1);
  if (!stage || stage.entityType !== "TASK") throw new Error("Etapa de workflow inválida para tarefas");
  if (stage.projectId && task.projectId && stage.projectId !== task.projectId) {
    throw new Error("Etapa pertence a outro projeto");
  }
  const now = new Date();
  await db.update(tasks).set({
    workflowStageId: stage.id,
    status: stage.isFinal ? "CONCLUIDA" : stage.position === 0 ? "A_FAZER" : "EM_ANDAMENTO",
    completedAt: stage.isFinal ? (task.completedAt ?? now) : null,
    updatedAt: now,
  }).where(eq(tasks.id, id));
}
