"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { projectFormSchema } from "@/lib/validations/project";
import {
  projectAdrSchema,
  projectArchitectureSchema,
  projectDataModelSchema,
  projectDocumentSchema,
  projectFeatureSchema,
  projectGeneralInfoSchema,
  projectModuleSchema,
  projectStageSchema,
  projectStrategySchema,
  projectTechnologySchema,
} from "@/lib/validations/project-planning";
import { createProject, getProjectById } from "@/modules/projects/service";
import {
  createAdr,
  createDocument,
  createFeature,
  createModule,
  createStage,
  createTechnology,
  deleteAdr,
  deleteDocument,
  deleteFeature,
  deleteModule,
  deleteStage,
  deleteTechnology,
  seedSuggestedStages,
  updateAdr,
  updateDocument,
  updateFeature,
  updateModule,
  updateProjectGeneralInfo,
  updateStage,
  updateTechnology,
  upsertProjectArchitecture,
  upsertProjectDataModel,
  upsertProjectStrategy,
} from "./service";

/** FormData usa nomes de campos iguais aos dos schemas; defaults cobrem selects vazios. */
function formValues(formData: FormData, defaults: Record<string, string> = {}) {
  const keys = new Set<string>([...formData.keys(), ...Object.keys(defaults)]);
  return Object.fromEntries([...keys].map((key) => {
    const raw = formData.get(key);
    const value = typeof raw === "string" ? raw : "";
    return [key, value === "" && defaults[key] !== undefined ? defaults[key] : value];
  }));
}

async function requireProject(projectId: string) {
  const project = await getProjectById(projectId);
  if (!project) throw new Error("Projeto não encontrado.");
  return project;
}

function revalidatePlanning(projectId: string) {
  revalidatePath("/projects");
  revalidatePath(`/projects/${projectId}`);
  revalidatePath(`/projects/planning/${projectId}`);
}

export async function updateProjectGeneralInfoAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectGeneralInfoSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  await updateProjectGeneralInfo(data.projectId, data);
  await logActivity({ action: "updated", entityType: "project", entityId: data.projectId, metadata: { section: "general_info" } });
  revalidatePlanning(data.projectId);
}

/** Alias curto usado pelo workspace de planejamento. */
export async function updateGeneralInfoAction(formData: FormData): Promise<void> {
  await updateProjectGeneralInfoAction(formData);
}

export async function saveStrategyAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectStrategySchema.parse(formValues(formData));
  await requireProject(data.projectId);
  const id = await upsertProjectStrategy(data);
  await logActivity({ action: "updated", entityType: "project_strategy", entityId: id, metadata: { projectId: data.projectId } });
  revalidatePlanning(data.projectId);
}

export async function saveArchitectureAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectArchitectureSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  const id = await upsertProjectArchitecture(data);
  await logActivity({ action: "updated", entityType: "project_architecture", entityId: id, metadata: { projectId: data.projectId } });
  revalidatePlanning(data.projectId);
}

export async function saveDataModelAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectDataModelSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  const id = await upsertProjectDataModel(data);
  await logActivity({ action: "updated", entityType: "project_data_model", entityId: id, metadata: { projectId: data.projectId } });
  revalidatePlanning(data.projectId);
}

export async function createTechnologyAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectTechnologySchema.parse(formValues(formData, { status: "PLANNED" }));
  await requireProject(data.projectId);
  const id = await createTechnology(data);
  await logActivity({ action: "created", entityType: "project_technology", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function updateTechnologyAction(id: string, formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectTechnologySchema.parse(formValues(formData, { status: "PLANNED" }));
  await requireProject(data.projectId);
  await updateTechnology(id, data);
  await logActivity({ action: "updated", entityType: "project_technology", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function deleteTechnologyAction(id: string, projectId: string): Promise<void> {
  await assertAccess();
  await requireProject(projectId);
  await deleteTechnology(id, projectId);
  await logActivity({ action: "deleted", entityType: "project_technology", entityId: id, metadata: { projectId } });
  revalidatePlanning(projectId);
}

export async function createModuleAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectModuleSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  const id = await createModule(data);
  await logActivity({ action: "created", entityType: "project_module", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function updateModuleAction(id: string, formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectModuleSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  await updateModule(id, data);
  await logActivity({ action: "updated", entityType: "project_module", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function deleteModuleAction(id: string, projectId: string): Promise<void> {
  await assertAccess();
  await requireProject(projectId);
  await deleteModule(id, projectId);
  await logActivity({ action: "deleted", entityType: "project_module", entityId: id, metadata: { projectId } });
  revalidatePlanning(projectId);
}

export async function createFeatureAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectFeatureSchema.parse(formValues(formData, { priority: "MEDIA", status: "NAO_INICIADA" }));
  await requireProject(data.projectId);
  const id = await createFeature(data);
  await logActivity({ action: "created", entityType: "project_feature", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function updateFeatureAction(id: string, formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectFeatureSchema.parse(formValues(formData, { priority: "MEDIA", status: "NAO_INICIADA" }));
  await requireProject(data.projectId);
  await updateFeature(id, data);
  await logActivity({ action: "updated", entityType: "project_feature", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function deleteFeatureAction(id: string, projectId: string): Promise<void> {
  await assertAccess();
  await requireProject(projectId);
  await deleteFeature(id, projectId);
  await logActivity({ action: "deleted", entityType: "project_feature", entityId: id, metadata: { projectId } });
  revalidatePlanning(projectId);
}

export async function createStageAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectStageSchema.parse(formValues(formData, { status: "PLANEJADA", priority: "MEDIA" }));
  await requireProject(data.projectId);
  const id = await createStage(data);
  await logActivity({ action: "created", entityType: "project_stage", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function updateStageAction(id: string, formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectStageSchema.parse(formValues(formData, { status: "PLANEJADA", priority: "MEDIA" }));
  await requireProject(data.projectId);
  await updateStage(id, data);
  await logActivity({ action: "updated", entityType: "project_stage", entityId: id, metadata: { projectId: data.projectId, name: data.name } });
  revalidatePlanning(data.projectId);
}

export async function deleteStageAction(id: string, projectId: string): Promise<void> {
  await assertAccess();
  await requireProject(projectId);
  await deleteStage(id, projectId);
  await logActivity({ action: "deleted", entityType: "project_stage", entityId: id, metadata: { projectId } });
  revalidatePlanning(projectId);
}

export async function seedSuggestedStagesAction(formData: FormData): Promise<void> {
  await assertAccess();
  const projectId = String(formData.get("projectId") ?? "").trim();
  await requireProject(projectId);
  const result = await seedSuggestedStages(projectId);
  await logActivity({
    action: "created",
    entityType: "project_stage",
    entityId: projectId,
    metadata: { projectId, source: "suggested", ...result },
  });
  revalidatePlanning(projectId);
}

export async function createDocumentAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectDocumentSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  const id = await createDocument(data);
  await logActivity({ action: "created", entityType: "project_document", entityId: id, metadata: { projectId: data.projectId, title: data.title } });
  revalidatePlanning(data.projectId);
}

export async function updateDocumentAction(id: string, formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectDocumentSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  await updateDocument(id, data);
  await logActivity({ action: "updated", entityType: "project_document", entityId: id, metadata: { projectId: data.projectId, title: data.title } });
  revalidatePlanning(data.projectId);
}

export async function deleteDocumentAction(id: string, projectId: string): Promise<void> {
  await assertAccess();
  await requireProject(projectId);
  await deleteDocument(id, projectId);
  await logActivity({ action: "deleted", entityType: "project_document", entityId: id, metadata: { projectId } });
  revalidatePlanning(projectId);
}

export async function createAdrAction(formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectAdrSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  const id = await createAdr(data);
  await logActivity({ action: "created", entityType: "project_adr", entityId: id, metadata: { projectId: data.projectId, title: data.title } });
  revalidatePlanning(data.projectId);
}

export async function updateAdrAction(id: string, formData: FormData): Promise<void> {
  await assertAccess();
  const data = projectAdrSchema.parse(formValues(formData));
  await requireProject(data.projectId);
  await updateAdr(id, data);
  await logActivity({ action: "updated", entityType: "project_adr", entityId: id, metadata: { projectId: data.projectId, title: data.title } });
  revalidatePlanning(data.projectId);
}

export async function deleteAdrAction(id: string, projectId: string): Promise<void> {
  await assertAccess();
  await requireProject(projectId);
  await deleteAdr(id, projectId);
  await logActivity({ action: "deleted", entityType: "project_adr", entityId: id, metadata: { projectId } });
  revalidatePlanning(projectId);
}

export async function createProjectWithPlanningAction(formData: FormData): Promise<void> {
  await assertAccess();
  const values = formValues(formData, { status: "not_started" });
  if (typeof values.identifier === "string") values.identifier = values.identifier.toUpperCase();
  const data = projectFormSchema.parse(values);
  const id = await createProject(data);
  await logActivity({ action: "created", entityType: "project", entityId: id, metadata: { name: data.name } });
  revalidatePlanning(id);
  revalidatePath("/dashboard");
  revalidatePath("/reports");
  revalidatePath("/reports/analytics");
  redirect(`/projects/planning/${id}`);
}

export async function convertFeatureToTaskAction(featureId: string) {
  await assertAccess();
  const { convertFeatureToTask } = await import("./service");
  const result = await convertFeatureToTask(featureId);
  await logActivity({ action: "converted", entityType: "project_feature", entityId: featureId, metadata: { target: "task", ...result } });
  revalidatePath("/tasks");
  revalidatePath("/projects/planning", "layout");
}

export async function convertFeatureToDemandAction(featureId: string) {
  await assertAccess();
  const { convertFeatureToDemand } = await import("./service");
  const result = await convertFeatureToDemand(featureId);
  await logActivity({ action: "converted", entityType: "project_feature", entityId: featureId, metadata: { target: "demand", ...result } });
  revalidatePath("/bugs");
  revalidatePath("/dashboard");
  revalidatePath("/projects/planning", "layout");
}
