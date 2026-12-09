"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/client";
import { savedLinks } from "@/lib/db/schema";
import { assertAccess } from "@/lib/security/access";

const linkSchema = z.object({
  title: z.string().trim().min(1).max(240),
  url: z.string().trim().url().max(2048).refine((value) => { try { const u = new URL(value); return u.protocol === "http:" || u.protocol === "https:"; } catch { return false; } }, "Use uma URL http/https válida"),
  description: z.string().trim().max(5000).optional().or(z.literal("")),
  category: z.string().trim().max(120).optional().or(z.literal("")),
  tags: z.string().trim().max(500).optional().or(z.literal("")),
  favorite: z.boolean().optional().default(false),
});

function s(fd: FormData, key: string): string { return String(fd.get(key) ?? ""); }
function tagsFromForm(value: string): string[] { return [...new Set(value.split(",").map((x) => x.trim()).filter(Boolean))].slice(0, 30); }
function parse(fd: FormData) { return linkSchema.parse({ title: s(fd, "title"), url: s(fd, "url"), description: s(fd, "description"), category: s(fd, "category"), tags: s(fd, "tags"), favorite: s(fd, "favorite") === "on" || s(fd, "favorite") === "true" }); }
function refresh(): void { revalidatePath("/personal/links"); revalidatePath("/personal"); revalidatePath("/dashboard"); }

export async function createSavedLinkAction(fd: FormData): Promise<void> { await assertAccess(); const data = parse(fd); await db.insert(savedLinks).values({ id: crypto.randomUUID(), title: data.title, url: data.url, description: data.description || null, category: data.category || null, tags: tagsFromForm(data.tags ?? ""), favorite: Boolean(data.favorite), createdAt: new Date(), updatedAt: new Date() }); refresh(); }
export async function updateSavedLinkAction(linkId: string, fd: FormData): Promise<void> { await assertAccess(); const data = parse(fd); await db.update(savedLinks).set({ title: data.title, url: data.url, description: data.description || null, category: data.category || null, tags: tagsFromForm(data.tags ?? ""), favorite: Boolean(data.favorite), updatedAt: new Date() }).where(eq(savedLinks.id, linkId)); refresh(); }
export async function deleteSavedLinkAction(linkId: string): Promise<void> { await assertAccess(); await db.delete(savedLinks).where(eq(savedLinks.id, linkId)); refresh(); }
export async function toggleSavedLinkFavoriteAction(linkId: string, value: boolean): Promise<void> { await assertAccess(); await db.update(savedLinks).set({ favorite: value, updatedAt: new Date() }).where(eq(savedLinks.id, linkId)); refresh(); }
export async function archiveSavedLinkAction(linkId: string, value: boolean): Promise<void> { await assertAccess(); await db.update(savedLinks).set({ archivedAt: value ? new Date() : null, updatedAt: new Date() }).where(eq(savedLinks.id, linkId)); refresh(); }
