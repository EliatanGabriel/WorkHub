import { desc, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { templates } from "@/lib/db/schema";
import { templateFormSchema, type TemplateFormValues } from "@/lib/validations/workhub2";
import { createProject } from "@/modules/projects/service";
import { createTask } from "@/modules/tasks/service";
import { createDemand } from "@/modules/demands/service";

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

/** Instancia o modelo criando a entidade correspondente com os dados do payload. */
export async function instantiateTemplate(id: string, overrides: { title?: string; projectId?: string }) {
  const [template] = await db.select().from(templates).where(eq(templates.id, id)).limit(1);
  if (!template) throw new Error("Modelo não encontrado");
  const payload = (template.payload ?? {}) as Record<string, unknown>;
  const rawTitle = overrides.title || String(payload.title ?? template.name);
  const title = rawTitle.trim().length >= 3 ? rawTitle : template.name; // target title min3
  const projectId = overrides.projectId || (typeof payload.projectId === "string" ? payload.projectId : undefined);
  if (template.kind === "PROJECT") {
    // preserve provided identifier if valid; otherwise generate a unique-enough one (projectFormSchema: 2..20, A-Z0-9_-)
    const payloadId = String(payload.identifier ?? "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 18);
    const fromName = title.toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 18) || "PROJ";
    const identifier = payloadId.length >= 2 ? payloadId : `${fromName}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    const projectName = title.trim().length >= 2 ? title : template.name;
    return { entityType: "project", entityId: await createProject({ name: projectName, description: String(payload.description ?? ""), identifier, category: "", status: "active", technologies: "", link1: "", link2: "", link3: "", startDate: "", endDate: "", notes: "" } as Parameters<typeof createProject>[0]) };
  }
  if (template.kind === "CHECKLIST") {
    return { entityType: "task", entityId: await createTask({ title, description: String(payload.description ?? ""), projectId: projectId ?? "", type: "PROFISSIONAL", priority: "MEDIA", status: "A_FAZER" } as Parameters<typeof createTask>[0]) };
  }
  return { entityType: "demand", entityId: await createDemand({ title, description: String(payload.description ?? ""), projectId: projectId ?? "", type: template.kind === "TEST_CASE" ? "TAREFA" : "MELHORIA", priority: "MEDIA", status: "BACKLOG" } as Parameters<typeof createDemand>[0]) };
}
