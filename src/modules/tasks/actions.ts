"use server";
import { assertAccess } from "@/lib/security/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { taskDependencyFormSchema, taskFormSchema } from "@/lib/validations/organization";
import { logActivity } from "@/lib/activity";
import {
  addTaskChecklist,
  createTask,
  createTaskDependency,
  deleteTask,
  deleteTaskChecklist,
  deleteTaskDependency,
  setTaskStatus,
  toggleTaskChecklist,
  updateTask,
} from "./service";

function s(fd: FormData, k: string) { return String(fd.get(k) ?? ""); }
function parse(fd: FormData) {
  const parsed = taskFormSchema.safeParse({
    title: s(fd,"title"), description: s(fd,"description"), categoryId: s(fd,"categoryId"), type: s(fd,"type")||"PROFISSIONAL",
    projectId: s(fd,"projectId"), demandId: s(fd,"demandId"), milestoneId: s(fd,"milestoneId"), assigneeId: s(fd,"assigneeId"), parentTaskId: s(fd,"parentTaskId"),
    priority: s(fd,"priority")||"MEDIA", status: s(fd,"status")||"A_FAZER", startDate: s(fd,"startDate"), dueDate: s(fd,"dueDate"),
    dueTime: s(fd,"dueTime"), estimatedMinutes: s(fd,"estimatedMinutes"), notes: s(fd,"notes"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Dados da tarefa inválidos");
  return parsed.data;
}

function revalidateAll(id?: string) { revalidatePath("/tasks"); revalidatePath("/calendar"); revalidatePath("/dashboard"); revalidatePath("/projects"); revalidatePath("/reports"); revalidatePath("/reports/analytics"); revalidatePath("/bugs"); if (id) revalidatePath(`/tasks/${id}`); }

export async function createTaskAction(fd: FormData) {
  await assertAccess(); const data=parse(fd); const id = await createTask(data); await logActivity({ action:"created", entityType:"task", entityId:id, metadata:{ title:data.title } }); revalidateAll(id); redirect(`/tasks/${id}`); }

export async function createTaskInlineAction(fd: FormData) {
  await assertAccess();
  const data = parse(fd);
  const id = await createTask(data);
  await logActivity({ action: "created", entityType: "task", entityId: id, metadata: { title: data.title } });
  revalidateAll(id);
  return id;
}
export async function updateTaskAction(id: string, fd: FormData) {
  await assertAccess(); const data=parse(fd); await updateTask(id, data); await logActivity({ action:"updated", entityType:"task", entityId:id, metadata:{ title:data.title } }); revalidateAll(id); redirect(`/tasks/${id}`); }

export async function updateTaskInlineAction(id: string, fd: FormData) {
  await assertAccess(); const data=parse(fd); await updateTask(id, data); await logActivity({ action:"updated", entityType:"task", entityId:id, metadata:{ title:data.title } }); revalidateAll(id); }
export async function setTaskStatusAction(id: string, status: "A_FAZER"|"EM_ANDAMENTO"|"CONCLUIDA"|"CANCELADA") {
  await assertAccess(); await setTaskStatus(id, status); await logActivity({ action: status==="CONCLUIDA"?"completed":"status_changed", entityType:"task", entityId:id, metadata:{ status } }); revalidateAll(id); }
export async function deleteTaskAction(id: string) {
  await assertAccess(); await deleteTask(id); revalidateAll(); redirect("/tasks"); }

export async function deleteTaskInlineAction(id: string) {
  await assertAccess(); await deleteTask(id); revalidateAll(); }
export async function addTaskChecklistAction(taskId: string, fd: FormData) {
  await assertAccess(); const title = s(fd,"title").trim(); if (title) await addTaskChecklist(taskId, title); revalidateAll(taskId); }
export async function toggleTaskChecklistAction(taskId: string, id: string, done: boolean) {
  await assertAccess();   await toggleTaskChecklist(taskId, id, done); revalidateAll(taskId); }
export async function deleteTaskChecklistAction(taskId: string, id: string) {
  await assertAccess();   await deleteTaskChecklist(taskId, id); revalidateAll(taskId); }

export async function createSubtaskAction(parentTaskId: string, fd: FormData) {
  await assertAccess();
  const data = parse(fd);
  const id = await createTask({ ...data, parentTaskId });
  await logActivity({ action: "created", entityType: "task", entityId: id, metadata: { title: data.title, parentTaskId } });
  revalidateAll(parentTaskId);
}

export async function createTaskDependencyAction(fd: FormData) {
  await assertAccess();
  const parsedDep = taskDependencyFormSchema.safeParse({
    fromTaskId: s(fd, "fromTaskId"),
    toTaskId: s(fd, "toTaskId"),
    type: s(fd, "type") || "FINISH_TO_START",
    lagDays: s(fd, "lagDays") || "0",
  });
  if (!parsedDep.success) throw new Error(parsedDep.error.issues[0]?.message ?? "Dados da dependência inválidos");
  const data = parsedDep.data;
  await createTaskDependency(data);
  await logActivity({ action: "created", entityType: "task_dependency", entityId: data.toTaskId, metadata: { fromTaskId: data.fromTaskId, type: data.type } });
  revalidateAll(data.fromTaskId);
  revalidateAll(data.toTaskId);
}

export async function deleteTaskDependencyAction(id: string, taskId?: string) {
  await assertAccess();
  await deleteTaskDependency(id);
  await logActivity({ action: "deleted", entityType: "task_dependency", entityId: id });
  revalidateAll(taskId);
}

export async function setTaskWorkflowStageAction(taskId: string, fd: FormData) {
  await assertAccess();
  const { setTaskWorkflowStage } = await import("./service");
  const stageId = String(fd.get("stageId") ?? "") || null;
  await setTaskWorkflowStage(taskId, stageId);
  await logActivity({ action: "updated", entityType: "task", entityId: taskId, metadata: { workflowStageId: stageId } });
  revalidateAll(taskId);
}
