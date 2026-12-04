import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, tasks, users } from "@/lib/db/schema";
import { userFormSchema, type UserFormValues } from "@/lib/validations/workhub2";

export async function listUsers() {
  return db.select({
    id: users.id,
    name: users.name,
    email: users.email,
  }).from(users).orderBy(asc(users.name));
}

export async function listUsersWithWorkload() {
  const rows = await db.select({
    id: users.id,
    name: users.name,
    email: users.email,
    role: users.role,
    active: users.active,
    createdAt: users.createdAt,
    assignedDemands: sql<number>`(select count(*) from ${demands} where ${demands.assigneeId} = ${users.id})`,
    assignedTasks: sql<number>`(select count(*) from ${tasks} where ${tasks.assigneeId} = ${users.id})`,
  }).from(users).orderBy(asc(users.name));
  return rows.map((row) => ({ ...row, assignedDemands: Number(row.assignedDemands), assignedTasks: Number(row.assignedTasks) }));
}

export async function getUserById(id: string) {
  const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return row ?? null;
}

export async function createUser(input: UserFormValues) {
  const data = userFormSchema.parse(input);
  const now = new Date();
  const id = crypto.randomUUID();
  await db.insert(users).values({
    id,
    name: data.name,
    email: data.email.toLowerCase(),
    role: data.role,
    active: data.active,
    emailVerified: false,
    createdAt: now,
    updatedAt: now,
  });
  return id;
}

export async function updateUser(id: string, input: UserFormValues) {
  const data = userFormSchema.parse(input);
  await db.update(users).set({
    name: data.name,
    email: data.email.toLowerCase(),
    role: data.role,
    active: data.active,
    updatedAt: new Date(),
  }).where(eq(users.id, id));
}

export async function setUserActive(id: string, active: boolean) {
  await db.update(users).set({ active, updatedAt: new Date() }).where(eq(users.id, id));
}

export async function deleteUser(id: string) {
  await db.delete(users).where(eq(users.id, id));
}
