"use server";
import { assertAccess } from "@/lib/security/access";
import { revalidatePath } from "next/cache";
import { categoryFormSchema } from "@/lib/validations/organization";
import { archiveCategory, createCategory, updateCategory } from "./service";

function parse(fd: FormData) { return categoryFormSchema.parse({ name: String(fd.get("name") ?? ""), description: String(fd.get("description") ?? ""), color: String(fd.get("color") ?? "#64748b") }); }

export async function createCategoryAction(fd: FormData) {
  await assertAccess(); await createCategory(parse(fd)); revalidatePath("/tasks"); revalidatePath("/calendar"); revalidatePath("/knowledge"); }
export async function updateCategoryAction(id: string, fd: FormData) {
  await assertAccess(); await updateCategory(id, parse(fd)); revalidatePath("/tasks"); revalidatePath("/calendar"); revalidatePath("/knowledge"); }
export async function archiveCategoryAction(id: string) {
  await assertAccess(); await archiveCategory(id); revalidatePath("/tasks"); revalidatePath("/calendar"); revalidatePath("/knowledge"); }
