import { eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { categories } from "@/lib/db/schema";
import { categoryFormSchema, type CategoryFormValues } from "@/lib/validations/organization";

export async function listCategories(opts?: { includeArchived?: boolean }) {
  const where = opts?.includeArchived ? undefined : isNull(categories.archivedAt);
  return db.select().from(categories).where(where).orderBy(categories.name);
}

export async function getCategoryById(id: string) {
  const [row] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
  return row ?? null;
}

export async function ensureDefaultCategories() {
  const existing = await db.select({ id: categories.id }).from(categories).limit(1);
  if (existing.length) return;
  const now = new Date();
  await db.insert(categories).values([
    { id: crypto.randomUUID(), name: "Trabalho", description: "Atividades profissionais", color: "#2563eb", createdAt: now, updatedAt: now },
    { id: crypto.randomUUID(), name: "Pessoal", description: "Atividades pessoais", color: "#16a34a", createdAt: now, updatedAt: now },
    { id: crypto.randomUUID(), name: "Estudos", description: "Aprendizado e acadêmico", color: "#9333ea", createdAt: now, updatedAt: now },
  ]);
}

export async function createCategory(input: CategoryFormValues) {
  const data = categoryFormSchema.parse(input);
  const now = new Date(); const id = crypto.randomUUID();
  await db.insert(categories).values({ id, name: data.name, description: data.description || null, color: data.color, createdAt: now, updatedAt: now });
  return id;
}

export async function updateCategory(id: string, input: CategoryFormValues) {
  const data = categoryFormSchema.parse(input);
  await db.update(categories).set({ name: data.name, description: data.description || null, color: data.color, updatedAt: new Date() }).where(eq(categories.id, id));
}

export async function archiveCategory(id: string) {
  await db.update(categories).set({ archivedAt: new Date(), updatedAt: new Date() }).where(eq(categories.id, id));
}
