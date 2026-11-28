"use server";
import { assertAccess } from "@/lib/security/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { qaCaseFormSchema, qaExecutionFormSchema, qaPlanFormSchema, qaSuiteFormSchema } from "@/lib/validations/qa";
import { logActivity } from "@/lib/activity";
import { createBugFromExecution, createQaCase, createQaExecution, createQaPlan, createQaSuite, deleteQaPlan, deleteQaSuite, updateQaCase, updateQaPlan, updateQaSuite } from "./service";

function s(v: FormDataEntryValue | null) { return String(v ?? ""); }

export async function createQaPlanAction(formData: FormData) {
  await assertAccess();
  const data = qaPlanFormSchema.parse({ projectId: s(formData.get("projectId")), name: s(formData.get("name")), description: s(formData.get("description")), objective: s(formData.get("objective")), scope: s(formData.get("scope")), preconditions: s(formData.get("preconditions")), status: s(formData.get("status")) || "RASCUNHO" });
  const id = await createQaPlan(data);
  revalidatePath("/qa"); revalidatePath("/qa/plans"); redirect(`/qa/plans/${id}`);
}

export async function updateQaPlanAction(id: string, formData: FormData) {
  await assertAccess();
  const data = qaPlanFormSchema.parse({ projectId: s(formData.get("projectId")), name: s(formData.get("name")), description: s(formData.get("description")), objective: s(formData.get("objective")), scope: s(formData.get("scope")), preconditions: s(formData.get("preconditions")), status: s(formData.get("status")) || "RASCUNHO" });
  await updateQaPlan(id, data);
  revalidatePath("/qa"); revalidatePath("/qa/plans"); revalidatePath(`/qa/plans/${id}`); redirect(`/qa/plans/${id}`);
}

export async function deleteQaPlanAction(id: string) {
  await assertAccess(); await deleteQaPlan(id); revalidatePath("/qa"); revalidatePath("/qa/plans"); redirect("/qa/plans"); }

export async function createQaSuiteAction(planId: string, formData: FormData) {
  await assertAccess();
  const data = qaSuiteFormSchema.parse({ planId, name: s(formData.get("name")), description: s(formData.get("description")), sortOrder: s(formData.get("sortOrder") || "0") });
  await createQaSuite(data);
  revalidatePath(`/qa/plans/${planId}`); revalidatePath("/qa");
}

export async function updateQaSuiteAction(id: string, planId: string, formData: FormData) {
  await assertAccess();
  const data = qaSuiteFormSchema.parse({ planId, name: s(formData.get("name")), description: s(formData.get("description")), sortOrder: s(formData.get("sortOrder") || "0") });
  await updateQaSuite(id, data);
  revalidatePath(`/qa/plans/${planId}`); revalidatePath("/qa");
}

export async function deleteQaSuiteAction(id: string, planId: string) {
  await assertAccess(); await deleteQaSuite(id); revalidatePath(`/qa/plans/${planId}`); revalidatePath("/qa"); }

function parseSteps(formData: FormData) {
  const raw = s(formData.get("stepsJson"));
  if (!raw) return [];
  try { return JSON.parse(raw); } catch { return []; }
}

export async function createQaCaseAction(formData: FormData) {
  await assertAccess();
  const data = qaCaseFormSchema.parse({ projectId: s(formData.get("projectId")), planId: s(formData.get("planId")), suiteId: s(formData.get("suiteId")), title: s(formData.get("title")), description: s(formData.get("description")), preconditions: s(formData.get("preconditions")), steps: parseSteps(formData), expectedResult: s(formData.get("expectedResult")), priority: s(formData.get("priority")) || "MEDIA", category: s(formData.get("category")), status: s(formData.get("status")) || "ATIVO" });
  const id = await createQaCase(data);
  revalidatePath("/qa"); revalidatePath("/qa/cases"); revalidatePath(`/qa/plans/${data.planId}`); redirect(`/qa/cases/${id}`);
}

export async function updateQaCaseAction(id: string, formData: FormData) {
  await assertAccess();
  const data = qaCaseFormSchema.parse({ projectId: s(formData.get("projectId")), planId: s(formData.get("planId")), suiteId: s(formData.get("suiteId")), title: s(formData.get("title")), description: s(formData.get("description")), preconditions: s(formData.get("preconditions")), steps: parseSteps(formData), expectedResult: s(formData.get("expectedResult")), priority: s(formData.get("priority")) || "MEDIA", category: s(formData.get("category")), status: s(formData.get("status")) || "ATIVO" });
  await updateQaCase(id, data);
  revalidatePath("/qa"); revalidatePath("/qa/cases"); revalidatePath(`/qa/cases/${id}`); revalidatePath(`/qa/plans/${data.planId}`); redirect(`/qa/cases/${id}`);
}

export async function createQaExecutionAction(caseId: string, formData: FormData) {
  await assertAccess();
  const data = qaExecutionFormSchema.parse({ caseId, executedAt: s(formData.get("executedAt")), testedVersion: s(formData.get("testedVersion")), gitBranch: s(formData.get("gitBranch")), environment: s(formData.get("environment")), platform: s(formData.get("platform")) || "WEB", observations: s(formData.get("observations")), result: s(formData.get("result")) });
  const id = await createQaExecution(data);
  await logActivity({ action: "qa_executed", entityType: "qa_execution", entityId: id, metadata: { caseId, result: data.result } });
  revalidatePath("/qa"); revalidatePath("/qa/cases"); revalidatePath(`/qa/cases/${caseId}`); revalidatePath(`/qa/executions/${id}`); revalidatePath("/dashboard"); revalidatePath("/reports"); redirect(`/qa/executions/${id}`);
}

export async function createBugFromExecutionAction(executionId: string, formData: FormData) {
  await assertAccess();
  const title = s(formData.get("title")).trim();
  const description = s(formData.get("description")).trim();
  const priority = (s(formData.get("priority")) || "ALTA") as "BAIXA" | "MEDIA" | "ALTA" | "CRITICA";
  if (!title) return { error: "Título obrigatório" };
  const res = await createBugFromExecution(executionId, { title, description, priority });
  if (!res.duplicate) await logActivity({ action: "bug_created_from_qa", entityType: "demand", entityId: res.demandId, metadata: { executionId } });
  revalidatePath(`/qa/executions/${executionId}`); revalidatePath("/demands"); revalidatePath("/qa"); revalidatePath("/dashboard"); revalidatePath("/reports");
  return res;
}
