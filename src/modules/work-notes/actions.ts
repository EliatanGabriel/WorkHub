"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { assertAccess } from "@/lib/security/access";
import { db } from "@/lib/db/client";
import { workNotes } from "@/lib/db/schema";

function s(fd: FormData, k: string) { return String(fd.get(k) ?? ""); }
function refresh() { revalidatePath("/work/notes"); revalidatePath("/work"); revalidatePath("/dashboard"); }
export async function createWorkNoteAction(fd: FormData) { await assertAccess(); const title = s(fd, "title").trim(); if (!title) throw new Error("Título obrigatório"); await db.insert(workNotes).values({ id: crypto.randomUUID(), title, content: s(fd, "content"), category: s(fd, "category") || null, projectId: s(fd, "projectId") || null, favorite: s(fd, "favorite") === "on", createdAt: new Date(), updatedAt: new Date() }); refresh(); }
export async function updateWorkNoteAction(noteId: string, fd: FormData) { await assertAccess(); await db.update(workNotes).set({ title: s(fd, "title"), content: s(fd, "content"), category: s(fd, "category") || null, projectId: s(fd, "projectId") || null, favorite: s(fd, "favorite") === "on", updatedAt: new Date() }).where(eq(workNotes.id, noteId)); refresh(); }
export async function deleteWorkNoteAction(noteId: string) { await assertAccess(); await db.delete(workNotes).where(eq(workNotes.id, noteId)); refresh(); }
export async function toggleWorkNoteFavoriteAction(noteId: string, value: boolean) { await assertAccess(); await db.update(workNotes).set({ favorite: value, updatedAt: new Date() }).where(eq(workNotes.id, noteId)); refresh(); }
