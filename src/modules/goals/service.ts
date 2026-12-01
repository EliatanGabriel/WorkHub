import { and, desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { goalHistory, goals, projects } from "@/lib/db/schema";
import { goalFormSchema, goalProgressSchema, type GoalFormValues } from "@/lib/validations/workhub2";
import { parseDateInput } from "@/lib/dates";

export type GoalProgressInput = { goalId: string; value: number; note?: string };

export async function listGoals(filters?: { status?: string; scope?: string }) {
  const conditions = [];
  if (filters?.status) conditions.push(eq(goals.status, filters.status as "ACTIVE"));
  if (filters?.scope) conditions.push(eq(goals.scope, filters.scope as "PERSONAL"));
  return db.select({ goal: goals, project: projects }).from(goals)
    .leftJoin(projects, eq(goals.projectId, projects.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(goals.createdAt)).limit(200);
}

export async function createGoal(input: GoalFormValues) {
  const data = goalFormSchema.parse(input);
  const id = crypto.randomUUID();
  await db.insert(goals).values({
    id, title: data.title, description: data.description || null, type: data.type,
    scope: data.scope, projectId: data.projectId || null, unit: data.unit, targetValue: data.targetValue,
    currentValue: data.currentValue, startDate: parseDateInput(data.startDate), dueDate: parseDateInput(data.dueDate),
    status: "ACTIVE", createdAt: new Date(), updatedAt: new Date(),
  });
  return id;
}

export async function updateGoal(id: string, input: GoalFormValues) {
  const data = goalFormSchema.parse(input);
  await db.update(goals).set({
    title: data.title, description: data.description || null, type: data.type, scope: data.scope,
    projectId: data.projectId || null, unit: data.unit, targetValue: data.targetValue,
    currentValue: data.currentValue, startDate: parseDateInput(data.startDate), dueDate: parseDateInput(data.dueDate), updatedAt: new Date(),
  }).where(eq(goals.id, id));
}

export async function deleteGoal(id: string) {
  await db.delete(goals).where(eq(goals.id, id));
}

export async function updateGoalProgress(input: GoalProgressInput) {
  const data = goalProgressSchema.parse(input);
  const [goal] = await db.select().from(goals).where(eq(goals.id, data.goalId)).limit(1);
  if (!goal) throw new Error("Meta não encontrada");
  const completed = data.value >= goal.targetValue;
  await db.update(goals).set({
    currentValue: data.value, status: completed ? "COMPLETED" : "ACTIVE",
    completedAt: completed ? new Date() : null, updatedAt: new Date(),
  }).where(eq(goals.id, data.goalId));
  await db.insert(goalHistory).values({
    id: crypto.randomUUID(), goalId: data.goalId,
    fromValue: goal.currentValue, toValue: data.value,
    note: data.note || null, createdAt: new Date(),
  });
}

export async function getGoalHistory(goalId: string) {
  return db.select().from(goalHistory).where(eq(goalHistory.goalId, goalId)).orderBy(desc(goalHistory.createdAt)).limit(50);
}