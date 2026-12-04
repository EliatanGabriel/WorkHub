"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { logActivity } from "@/lib/activity";
import { userFormSchema } from "@/lib/validations/workhub2";
import { createUser, deleteUser, setUserActive, updateUser } from "./service";

function parse(fd: FormData) {
  return userFormSchema.parse({
    name: String(fd.get("name") ?? ""),
    email: String(fd.get("email") ?? ""),
    role: String(fd.get("role") ?? "MEMBER"),
    active: ["on", "true", "1"].includes(String(fd.get("active") ?? "")),
  });
}

export async function createUserAction(fd: FormData): Promise<{ ok: boolean; message: string }> {
  await assertAccess();
  try {
    const data = parse(fd);
    const id = await createUser(data);
    await logActivity({ action: "created", entityType: "user", entityId: id, metadata: { email: data.email, role: data.role } });
    revalidatePath("/users");
    return { ok: true, message: "Usuário criado." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao criar usuário";
    return { ok: false, message: /UNIQUE/i.test(message) ? "Já existe um usuário com esse e-mail." : message };
  }
}

export async function updateUserAction(id: string, fd: FormData): Promise<{ ok: boolean; message: string }> {
  await assertAccess();
  try {
    const data = parse(fd);
    await updateUser(id, data);
    await logActivity({ action: "updated", entityType: "user", entityId: id, metadata: { email: data.email, role: data.role } });
    revalidatePath("/users");
    return { ok: true, message: "Usuário atualizado." };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha ao atualizar usuário";
    return { ok: false, message: /UNIQUE/i.test(message) ? "Já existe um usuário com esse e-mail." : message };
  }
}

export async function toggleUserActiveAction(id: string, active: boolean) {
  await assertAccess();
  await setUserActive(id, active);
  await logActivity({ action: active ? "activated" : "deactivated", entityType: "user", entityId: id });
  revalidatePath("/users");
}

export async function deleteUserAction(id: string) {
  await assertAccess();
  await deleteUser(id);
  await logActivity({ action: "deleted", entityType: "user", entityId: id });
  revalidatePath("/users");
}
