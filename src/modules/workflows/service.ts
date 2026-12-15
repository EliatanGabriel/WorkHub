import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { demands, projects, tasks, workflowStages } from "@/lib/db/schema";
import { workflowStageFormSchema, type WorkflowStageFormValues } from "@/lib/validations/workhub2";
import { normalizeWorkflowName } from "@/lib/workflows";

type WorkflowEntityType = "DEMAND" | "TASK";

export { normalizeWorkflowName } from "@/lib/workflows";

function scopeConditions(projectId: string | null, entityType: WorkflowEntityType) {
  return [
    projectId ? eq(workflowStages.projectId, projectId) : isNull(workflowStages.projectId),
    eq(workflowStages.entityType, entityType),
  ];
}

async function assertNameAvailable(input: {
  projectId: string | null;
  entityType: WorkflowEntityType;
  name: string;
  excludeId?: string;
}) {
  const conditions = scopeConditions(input.projectId, input.entityType);
  if (input.excludeId) conditions.push(ne(workflowStages.id, input.excludeId));
  const rows = await db
    .select({ name: workflowStages.name })
    .from(workflowStages)
    .where(and(...conditions));
  const normalized = normalizeWorkflowName(input.name);
  if (rows.some((row) => normalizeWorkflowName(row.name) === normalized)) {
    throw new Error("Já existe uma etapa com esse nome neste fluxo.");
  }
}

async function nextPosition(projectId: string | null, entityType: WorkflowEntityType) {
  const [row] = await db
    .select({ max: sql<number | null>`max(${workflowStages.position})` })
    .from(workflowStages)
    .where(and(...scopeConditions(projectId, entityType)));
  return Number(row?.max ?? -1) + 1;
}

export async function listWorkflowStages(filters?: { projectId?: string; entityType?: WorkflowEntityType }) {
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
    .orderBy(asc(workflowStages.projectId), asc(workflowStages.entityType), asc(workflowStages.position));
}

export async function createWorkflowStage(input: WorkflowStageFormValues) {
  const data = workflowStageFormSchema.parse(input);
  const projectId = data.projectId || null;
  await assertNameAvailable({ projectId, entityType: data.entityType, name: data.name });
  const id = crypto.randomUUID();
  const position = await nextPosition(projectId, data.entityType);
  await db.insert(workflowStages).values({
    id,
    projectId,
    entityType: data.entityType,
    name: data.name,
    color: data.color,
    position,
    isFinal: data.isFinal,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return id;
}

export async function updateWorkflowStage(id: string, input: WorkflowStageFormValues) {
  const data = workflowStageFormSchema.parse(input);
  const projectId = data.projectId || null;
  const [existing] = await db
    .select({ projectId: workflowStages.projectId, entityType: workflowStages.entityType, position: workflowStages.position })
    .from(workflowStages)
    .where(eq(workflowStages.id, id))
    .limit(1);
  if (!existing) throw new Error("Etapa não encontrada.");
  await assertNameAvailable({ projectId, entityType: data.entityType, name: data.name, excludeId: id });
  const movedToAnotherFlow = existing.projectId !== projectId || existing.entityType !== data.entityType;
  const position = movedToAnotherFlow ? await nextPosition(projectId, data.entityType) : existing.position;
  await db.update(workflowStages).set({
    projectId,
    entityType: data.entityType,
    name: data.name,
    color: data.color,
    position,
    isFinal: data.isFinal,
    updatedAt: new Date(),
  }).where(eq(workflowStages.id, id));
}

export async function deleteWorkflowStage(id: string) {
  await db.transaction(async (tx) => {
    await tx.update(demands).set({ workflowStageId: null, updatedAt: new Date() }).where(eq(demands.workflowStageId, id));
    await tx.update(tasks).set({ workflowStageId: null, updatedAt: new Date() }).where(eq(tasks.workflowStageId, id));
    await tx.delete(workflowStages).where(eq(workflowStages.id, id));
  });
}

export async function reorderWorkflowStages(ids: string[]) {
  const unique = Array.from(new Set(ids));
  if (unique.length === 0) return;
  if (unique.length !== ids.length) throw new Error("Lista de ordenação inválida.");

  const rows = await db
    .select({ id: workflowStages.id, projectId: workflowStages.projectId, entityType: workflowStages.entityType })
    .from(workflowStages)
    .where(inArray(workflowStages.id, unique));
  if (rows.length !== unique.length) throw new Error("Uma ou mais etapas não foram encontradas.");

  const [first] = rows;
  if (rows.some((row) => row.projectId !== first.projectId || row.entityType !== first.entityType)) {
    throw new Error("Todas as etapas devem pertencer ao mesmo fluxo.");
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    for (let index = 0; index < unique.length; index += 1) {
      await tx.update(workflowStages)
        .set({ position: index, updatedAt: now })
        .where(eq(workflowStages.id, unique[index]));
    }
  });
}

