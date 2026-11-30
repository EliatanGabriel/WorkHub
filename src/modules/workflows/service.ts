import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, projects, workflowStages } from "@/lib/db/schema";
import { workflowStageFormSchema, type WorkflowStageFormValues } from "@/lib/validations/workhub2";

export async function listWorkflowStages(filters?: { projectId?: string; entityType?: "DEMAND" | "TASK" }) {
  const conditions = [];
  if (filters?.projectId) conditions.push(eq(workflowStages.projectId, filters.projectId));
  else conditions.push(isNull(workflowStages.projectId));
  if (filters?.entityType) conditions.push(eq(workflowStages.entityType, filters.entityType));
  return db.select({ stage: workflowStages, project: projects })
    .from(workflowStages).leftJoin(projects, eq(workflowStages.projectId, projects.id))
    .where(and(...conditions)).orderBy(asc(workflowStages.position)).limit(100);
}

export async function listAllWorkflowStages() {
  return db.select({ stage: workflowStages, project: projects })
    .from(workflowStages).leftJoin(projects, eq(workflowStages.projectId, projects.id))
    .orderBy(asc(workflowStages.projectId), asc(workflowStages.position)).limit(200);
}

export async function createWorkflowStage(input: WorkflowStageFormValues) {
  const data = workflowStageFormSchema.parse(input);
  const id = crypto.randomUUID();
  await db.insert(workflowStages).values({
    id, projectId: data.projectId || null, entityType: data.entityType,
    name: data.name, color: data.color, position: 0, isFinal: data.isFinal,
    createdAt: new Date(), updatedAt: new Date(),
  });
  return id;
}

export async function updateWorkflowStage(id: string, input: WorkflowStageFormValues) {
  const data = workflowStageFormSchema.parse(input);
  await db.update(workflowStages).set({
    projectId: data.projectId || null, name: data.name, color: data.color,
    isFinal: data.isFinal, updatedAt: new Date(),
  }).where(eq(workflowStages.id, id));
}

export async function deleteWorkflowStage(id: string) {
  await db.delete(workflowStages).where(eq(workflowStages.id, id));
}

export async function reorderWorkflowStages(ids: string[]) {
  for (let i = 0; i < ids.length; i += 1) {
    await db.update(workflowStages).set({ position: i, updatedAt: new Date() }).where(eq(workflowStages.id, ids[i]));
  }
}

/** Conta demandas por etapa configurada do projeto. */
export async function getWorkflowUsage(projectId: string) {
  const stages = await listWorkflowStages({ projectId, entityType: "DEMAND" });
  const counts = await db.select({ status: demands.status, count: demands.id })
    .from(demands).where(eq(demands.projectId, projectId));
  return stages.map(({ stage }) => ({ stage, count: counts.filter((c) => c.status === stage.name).length }));
}
