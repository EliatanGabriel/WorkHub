"use server";
import { assertAccess } from "@/lib/security/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { taskFormSchema } from "@/lib/validations/organization";
import { logActivity } from "@/lib/activity";
import { addTaskChecklist, createTask, deleteTask, deleteTaskChecklist, setTaskStatus, toggleTaskChecklist, updateTask } from "./service";

function s(fd: FormData, k: string) { return String(fd.get(k) ?? ""); }
function parse(fd: FormData) {
  return taskFormSchema.parse({ title: s(fd,"title"), description: s(fd,"description"), categoryId: s(fd,"categoryId"), type: s(fd,"type")||"PROFISSIONAL", projectId: s(fd,"projectId"), priority: s(fd,"priority")||"MEDIA", status: s(fd,"status")||"A_FAZER", startDate: s(fd,"startDate"), dueDate: s(fd,"dueDate"), dueTime: s(fd,"dueTime"), estimatedMinutes: s(fd,"estimatedMinutes"), notes: s(fd,"notes") });
}

function revalidateAll(id?: string) { revalidatePath("/tasks"); revalidatePath("/calendar"); revalidatePath("/dashboard"); revalidatePath("/projects"); revalidatePath("/reports"); if (id) revalidatePath(`/tasks/${id}`); }

export async function createTaskAction(fd: FormData) {
  await assertAccess(); const data=parse(fd); const id = await createTask(data); await logActivity({ action:"created", entityType:"task", entityId:id, metadata:{ title:data.title } }); revalidateAll(id); redirect(`/tasks/${id}`); }
export async function updateTaskAction(id: string, fd: FormData) {
  await assertAccess(); const data=parse(fd); await updateTask(id, data); await logActivity({ action:"updated", entityType:"task", entityId:id, metadata:{ title:data.title } }); revalidateAll(id); redirect(`/tasks/${id}`); }
export async function setTaskStatusAction(id: string, status: "A_FAZER"|"EM_ANDAMENTO"|"CONCLUIDA"|"CANCELADA") {
  await assertAccess(); await setTaskStatus(id, status); await logActivity({ action: status==="CONCLUIDA"?"completed":"status_changed", entityType:"task", entityId:id, metadata:{ status } }); revalidateAll(id); }
export async function deleteTaskAction(id: string) {
  await assertAccess(); await deleteTask(id); revalidateAll(); redirect("/tasks"); }
export async function addTaskChecklistAction(taskId: string, fd: FormData) {
  await assertAccess(); const title = s(fd,"title").trim(); if (title) await addTaskChecklist(taskId, title); revalidateAll(taskId); }
export async function toggleTaskChecklistAction(taskId: string, id: string, done: boolean) {
  await assertAccess();   await toggleTaskChecklist(taskId, id, done); revalidateAll(taskId); }
export async function deleteTaskChecklistAction(taskId: string, id: string) {
  await assertAccess();   await deleteTaskChecklist(taskId, id); revalidateAll(taskId); }
