import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { goalHistory, goals, projects } from "@/lib/db/schema";
import { goalFormSchema, goalProgressSchema, type GoalFormValues } from "@/lib/validations/workhub2";
import { parseDateInput } from "@/lib/dates";

export type GoalProgressInput = { goalId: string; value: number; note?: string };

export async function listGoals(filters?: { status?: string; scope?: string; category?: string }) {
  const conditions = [];
  if (filters?.status) conditions.push(eq(goals.status, filters.status as "ACTIVE"));
  if (filters?.scope) conditions.push(eq(goals.scope, filters.scope as "PERSONAL"));
  if (filters?.category) conditions.push(eq(goals.category, filters.category));
  return db.select({ goal: goals, project: projects }).from(goals)
    .leftJoin(projects, eq(goals.projectId, projects.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(goals.createdAt)).limit(200);
}

function normalizeGoal(data: GoalFormValues, currentValue = 0, completedAt: Date | null = null, existingTarget = 100) {
  const isBoolean = data.type === "BOOLEAN";
  const targetValue = isBoolean ? 1 : Math.max(1, existingTarget);
  const nextValue = isBoolean ? (currentValue >= 1 ? 1 : 0) : Math.min(Math.max(0, currentValue), targetValue);
  const completed = nextValue >= targetValue;
  return {
    ...data,
    category: data.category?.trim() || "Geral",
    targetValue,
    currentValue: nextValue,
    status: completed ? "COMPLETED" as const : "ACTIVE" as const,
    completedAt: completed ? (completedAt ?? new Date()) : null,
  };
}

export async function createGoal(input: GoalFormValues) {
  const data = normalizeGoal(goalFormSchema.parse(input), 0, null, 100);
  const id = crypto.randomUUID();
  await db.insert(goals).values({
    id,
    title: data.title,
    description: data.description || null,
    type: data.type,
    scope: data.scope,
    projectId: data.projectId || null,
    category: data.category,
    targetValue: data.targetValue,
    currentValue: data.currentValue,
    startDate: parseDateInput(data.startDate),
    dueDate: parseDateInput(data.dueDate),
    status: data.status,
    completedAt: data.completedAt,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return id;
}

export async function updateGoal(id: string, input: GoalFormValues) {
  const [existing] = await db.select().from(goals).where(eq(goals.id, id)).limit(1);
  if (!existing) throw new Error("Meta não encontrada");
  const data = normalizeGoal(goalFormSchema.parse(input), existing.currentValue, existing.completedAt, existing.targetValue);
  await db.update(goals).set({
    title: data.title,
    description: data.description || null,
    type: data.type,
    scope: data.scope,
    projectId: data.projectId || null,
    category: data.category,
    targetValue: data.targetValue,
    currentValue: data.currentValue,
    startDate: parseDateInput(data.startDate),
    dueDate: parseDateInput(data.dueDate),
    status: data.status,
    completedAt: data.completedAt,
    updatedAt: new Date(),
  }).where(eq(goals.id, id));
}

export async function deleteGoal(id: string) {
  await db.delete(goals).where(eq(goals.id, id));
}

export async function updateGoalProgress(input: GoalProgressInput) {
  const data = goalProgressSchema.parse(input);
  const [goal] = await db.select().from(goals).where(eq(goals.id, data.goalId)).limit(1);
  if (!goal) throw new Error("Meta não encontrada");
  const nextValue = goal.type === "BOOLEAN"
    ? (data.value >= 1 ? 1 : 0)
    : Math.min(Math.max(0, data.value), goal.targetValue);
  const completed = nextValue >= goal.targetValue;
  await db.update(goals).set({
    currentValue: nextValue,
    status: completed ? "COMPLETED" : "ACTIVE",
    completedAt: completed ? (goal.completedAt ?? new Date()) : null,
    updatedAt: new Date(),
  }).where(eq(goals.id, data.goalId));
  if (nextValue !== goal.currentValue) {
    await db.insert(goalHistory).values({
      id: crypto.randomUUID(),
      goalId: data.goalId,
      fromValue: goal.currentValue,
      toValue: nextValue,
      note: data.note || null,
      createdAt: new Date(),
    });
  }
}

export async function getGoalHistory(goalId: string) {
  return db.select().from(goalHistory).where(eq(goalHistory.goalId, goalId)).orderBy(desc(goalHistory.createdAt)).limit(50);
}
