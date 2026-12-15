import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { templates } from "@/lib/db/schema";
import { templateFormSchema, type TemplateFormValues } from "@/lib/validations/workhub2";
import { createProject } from "@/modules/projects/service";
import { createTask } from "@/modules/tasks/service";

export type TemplateKind = "PROJECT" | "DEMAND" | "TEST_PLAN" | "TEST_CASE" | "CHECKLIST";

export async function listTemplates(kind?: TemplateKind) {
  return db.select().from(templates).where(kind ? eq(templates.kind, kind) : undefined).orderBy(desc(templates.createdAt)).limit(200);
}

export async function createTemplate(input: TemplateFormValues) {
  const data = templateFormSchema.parse(input);
  let payload: Record<string, unknown> = {};
  if (data.payload) {
    try { payload = JSON.parse(data.payload) as Record<string, unknown>; } catch { throw new Error("Payload JSON inválido"); }
  }
  const id = crypto.randomUUID();
  await db.insert(templates).values({
    id, kind: data.kind, name: data.name, description: data.description || null,
    payload, createdAt: new Date(), updatedAt: new Date(),
  });
  return id;
}

export async function getTemplateById(id: string) {
  const [row] = await db.select().from(templates).where(eq(templates.id, id)).limit(1);
  return row ?? null;
}

export async function deleteTemplate(id: string) {
  await db.delete(templates).where(eq(templates.id, id));
}

/** Update an existing template (name/type/description/payload); preserves id + createdAt. */
export async function updateTemplate(id: string, input: TemplateFormValues) {
  const data = templateFormSchema.parse(input);
  let payload: Record<string, unknown> = {};
  if (data.payload) {
    try { payload = JSON.parse(data.payload) as Record<string, unknown>; } catch { throw new Error("Payload JSON inválido"); }
  }
  await db.update(templates).set({ kind: data.kind, name: data.name, description: data.description || null, payload, updatedAt: new Date() }).where(eq(templates.id, id));
  return id;
}

/** Duplicate into a new independent record; original untouched. */
export async function duplicateTemplate(id: string) {
  const [row] = await db.select().from(templates).where(eq(templates.id, id)).limit(1);
  if (!row) throw new Error("Modelo não encontrado");
  const newId = crypto.randomUUID();
  const now = new Date();
  await db.insert(templates).values({ id: newId, kind: row.kind, name: `${row.name} (cópia)`, description: row.description, payload: row.payload ?? {}, createdAt: now, updatedAt: now });
  return newId;
}

/** Instancia o modelo criando a entidade correspondente ao seu tipo, preservando o payload. */
export async function instantiateTemplate(id: string, overrides: { title?: string; projectId?: string; planId?: string; versionId?: string }) {
  const [template] = await db.select().from(templates).where(eq(templates.id, id)).limit(1);
  if (!template) throw new Error("Modelo não encontrado");
  const payloadRaw = (template.payload ?? {}) as Record<string, unknown> | unknown[];
  const payload: Record<string, unknown> = Array.isArray(payloadRaw) ? {} : payloadRaw;
  const checklistItemsRaw: Array<{ title?: unknown; done?: unknown }> = Array.isArray(payloadRaw)
    ? (payloadRaw as Array<{ title?: unknown; done?: unknown }>)
    : Array.isArray(payload.items)
      ? (payload.items as Array<{ title?: unknown; done?: unknown }>)
      : [];
  const rawTitle = overrides.title || String(payload.title ?? template.name);
  const title = rawTitle.trim().length >= 3 ? rawTitle : template.name;
  const projectId = overrides.projectId || (typeof payload.projectId === "string" && payload.projectId ? payload.projectId : undefined);
  const str = (v: unknown) => (typeof v === "string" ? v : "");

  if (template.kind === "PROJECT") {
    const payloadId = String(payload.identifier ?? "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 18);
    const fromName = title.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 18) || "PROJ";
    const identifier = payloadId.length >= 2 ? payloadId : `${fromName}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    const projectName = title.trim().length >= 2 ? title : template.name;
    const entityId = await createProject({
      name: projectName,
      description: str(payload.description),
      identifier,
      category: str(payload.category),
      status: "active",
      technologies: str(payload.technologies),
      link1: "", link2: "", link3: "", startDate: "", endDate: "",
      notes: str(payload.notes),
      problem: str(payload.problem), mainObjective: str(payload.mainObjective),
      targetAudience: str(payload.targetAudience), projectType: str(payload.projectType),
      businessModel: str(payload.businessModel),
    } as Parameters<typeof createProject>[0]);
    return { entityType: "project", entityId };
  }

  if (template.kind === "DEMAND") {
    const { createDemand } = await import("@/modules/demands/service");
    const { demandPriorityValues, demandTypeValues } = await import("@/lib/db/schema/demands");
    const type = typeof payload.type === "string" && (demandTypeValues as readonly string[]).includes(payload.type) ? payload.type : "IMPLEMENTACAO";
    const priority = typeof payload.priority === "string" && (demandPriorityValues as readonly string[]).includes(payload.priority) ? payload.priority : "MEDIA";
    const entityId = await createDemand({
      title,
      description: str(payload.description),
      type: type as "BUG" | "MELHORIA" | "IMPLEMENTACAO" | "TAREFA",
      priority: priority as "URGENTE",
      status: "BACKLOG",
      projectId: projectId ?? "",
      assigneeId: "",
      milestoneId: "",
      dueDate: "",
      acceptanceCriteria: str(payload.acceptanceCriteria),
      technicalNotes: `Origem: modelo ${template.id} (${template.name})`,
      severity: typeof payload.severity === "string" ? payload.severity : undefined,
    });
    return { entityType: "demand", entityId };
  }

  if (template.kind === "TEST_PLAN") {
    if (!projectId) throw new Error("Selecione um projeto para criar o plano de teste a partir deste modelo.");
    const { createQaPlan } = await import("@/modules/qa/service");
    const entityId = await createQaPlan({
      projectId,
      name: title,
      description: str(payload.description),
      objective: str(payload.objective),
      scope: str(payload.scope),
      preconditions: str(payload.preconditions),
      status: "RASCUNHO",
    });
    return { entityType: "qa_plan", entityId };
  }

  if (template.kind === "TEST_CASE") {
    const { createQaCase, getQaPlanById } = await import("@/modules/qa/service");
    const planId = overrides.planId || (typeof payload.planId === "string" && payload.planId ? payload.planId : "");
    if (!planId) throw new Error("Este modelo de caso de teste precisa de um plano vinculado (defina planId no payload do modelo).");
    const planData = await getQaPlanById(planId);
    if (!planData) throw new Error("Plano de teste do modelo não encontrado");
    const caseProjectId = projectId || planData.plan.projectId;
    const steps = Array.isArray(payload.steps) ? (payload.steps as Array<{ order?: number; action?: string; expected?: string }>) : [];
    const checklist = checklistItemsRaw.map((item) => ({ title: String(item.title ?? "Item"), done: Boolean(item.done) }));
    const entityId = await createQaCase({
      projectId: caseProjectId,
      planId,
      suiteId: typeof payload.suiteId === "string" ? payload.suiteId : "",
      title,
      description: str(payload.description),
      preconditions: str(payload.preconditions),
      steps,
      expectedResult: str(payload.expectedResult),
      acceptanceCriteria: str(payload.acceptanceCriteria),
      checklist,
      demandId: "",
      priority: typeof payload.priority === "string" ? (payload.priority as "MEDIA") : "MEDIA",
      category: str(payload.category),
      status: "ATIVO",
    } as Parameters<typeof createQaCase>[0]);
    return { entityType: "qa_case", entityId };
  }

  if (template.kind === "CHECKLIST") {
    const items = checklistItemsRaw
      .map((item) => ({ title: String(item.title ?? "").trim(), done: Boolean(item.done) }))
      .filter((item) => item.title.length > 0);
    if (!items.length) throw new Error("Este modelo de checklist não possui itens para criar.");
    const versionId = overrides.versionId || (typeof payload.versionId === "string" && payload.versionId ? payload.versionId : "");
    if (versionId) {
      const { releaseChecklists } = await import("@/lib/db/schema");
      const now = new Date();
      await db.insert(releaseChecklists).values(items.map((item, position) => ({
        id: crypto.randomUUID(), versionId, title: item.title, done: item.done, position, createdAt: now, updatedAt: now,
      })));
      return { entityType: "release", entityId: versionId };
    }
    const entityId = await createTask({
      title,
      description: str(payload.description) || `Checklist criado a partir do modelo ${template.name}`,
      projectId: projectId ?? "",
      type: "PROFISSIONAL",
      priority: "MEDIA",
      status: "A_FAZER",
    } as Parameters<typeof createTask>[0]);
    const { taskChecklists } = await import("@/lib/db/schema");
    const now = new Date();
    await db.insert(taskChecklists).values(items.map((item, position) => ({
      id: crypto.randomUUID(), taskId: entityId, title: item.title, done: item.done, position, createdAt: now, updatedAt: now,
    })));
    return { entityType: "task", entityId };
  }

  throw new Error(`Tipo de modelo sem destino suportado: ${template.kind}`);
}
