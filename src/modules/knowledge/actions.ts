"use server";
import { assertAccess } from "@/lib/security/access";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { knowledgeNoteFormSchema } from "@/lib/validations/organization";
import { logActivity } from "@/lib/activity";
import { archiveKnowledgeNote, createKnowledgeNote, deleteKnowledgeNote, toggleKnowledgeFavorite, unarchiveKnowledgeNote, updateKnowledgeNote } from "./service";

function s(fd: FormData, k: string) { return String(fd.get(k) ?? ""); }
function parse(fd: FormData) { return knowledgeNoteFormSchema.parse({ title: s(fd,"title"), content: s(fd,"content"), categoryId: s(fd,"categoryId"), projectId: s(fd,"projectId"), tags: s(fd,"tags"), isFavorite: s(fd,"isFavorite") === "on" }); }
function rev(id?: string) { revalidatePath("/knowledge"); revalidatePath("/projects"); revalidatePath("/dashboard"); revalidatePath("/reports"); if (id) revalidatePath(`/knowledge/${id}`); }

export async function createKnowledgeNoteAction(fd: FormData) {
  await assertAccess(); const data=parse(fd); const id = await createKnowledgeNote(data); await logActivity({ action:"created", entityType:"knowledge_note", entityId:id, metadata:{ title:data.title } }); rev(id); redirect(`/knowledge/${id}`); }
export async function updateKnowledgeNoteAction(id: string, fd: FormData) {
  await assertAccess(); const data=parse(fd); await updateKnowledgeNote(id, data); await logActivity({ action:"updated", entityType:"knowledge_note", entityId:id, metadata:{ title:data.title } }); rev(id); redirect(`/knowledge/${id}`); }
export async function toggleKnowledgeFavoriteAction(id: string, value: boolean) {
  await assertAccess(); await toggleKnowledgeFavorite(id, value); rev(id); }
export async function archiveKnowledgeNoteAction(id: string) {
  await assertAccess(); await archiveKnowledgeNote(id); rev(); redirect("/knowledge"); }
export async function unarchiveKnowledgeNoteAction(id: string) {
  await assertAccess(); await unarchiveKnowledgeNote(id); rev(id); }
export async function deleteKnowledgeNoteAction(id: string) {
  await assertAccess(); await deleteKnowledgeNote(id); rev(); redirect("/knowledge"); }
