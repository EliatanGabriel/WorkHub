"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logActivity } from "@/lib/activity";
import { assertAccess } from "@/lib/security/access";
import { preferencesSchema, profileSchema, systemSchema, retentionPolicySchema } from "@/lib/validations/settings";
import { setSettingsSection, setRetentionPolicy } from "./service";

function fail(message: string): never {
  redirect(`/settings?error=${encodeURIComponent(message)}`);
}

function rawForm(formData: FormData) {
  return Object.fromEntries(formData.entries());
}

function saved() {
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  redirect(`/settings?saved=${encodeURIComponent("Configurações salvas")}`);
}

export async function saveProfileAction(formData: FormData) {
  await assertAccess();
  const parsed = profileSchema.safeParse(rawForm(formData));
  if (!parsed.success) fail(parsed.error.issues[0]?.message ?? "Não foi possível salvar o perfil.");
  await setSettingsSection("profile", parsed.data);
  await logActivity({ action: "settings.profile.updated", entityType: "settings", entityId: "profile" });
  saved();
}

export async function savePreferencesAction(formData: FormData) {
  await assertAccess();
  const parsed = preferencesSchema.safeParse(rawForm(formData));
  if (!parsed.success) fail(parsed.error.issues[0]?.message ?? "Não foi possível salvar as preferências.");
  await setSettingsSection("preferences", parsed.data);
  await logActivity({ action: "settings.preferences.updated", entityType: "settings", entityId: "preferences" });
  saved();
}

export async function saveSystemAction(formData: FormData) {
  await assertAccess();
  const parsed = systemSchema.safeParse(rawForm(formData));
  if (!parsed.success) fail(parsed.error.issues[0]?.message ?? "Não foi possível salvar os parâmetros.");
  await setSettingsSection("system", parsed.data);
  await logActivity({ action: "settings.system.updated", entityType: "settings", entityId: "system" });
  saved();
}

export async function saveRetentionPolicyAction(formData: FormData) {
  await assertAccess();
  const parsed = retentionPolicySchema.safeParse(rawForm(formData));
  if (!parsed.success) fail(parsed.error.issues[0]?.message ?? "Não foi possível salvar a política de retenção.");
  await setRetentionPolicy(parsed.data);
  await logActivity({ action: "settings.retentionPolicy.updated", entityType: "settings", entityId: "retentionPolicy" });
  saved();
}

export async function runBackupAction() {
  await assertAccess();
  const { executeScheduledBackup } = await import("@/lib/backup/scheduled-backup");
  const result = await executeScheduledBackup();
  revalidatePath("/settings");
  if (result.status === "completed") {
    await logActivity({ action: "backup.manual.completed", entityType: "system", entityId: result.executionId });
    redirect("/settings?saved=" + encodeURIComponent(`Backup concluído (${result.executionId})`));
  }
  if (result.status === "disabled") {
    fail("Backups automáticos estão desativados. Ative a política de retenção para executar o backup.");
  }
  if (result.status === "locked") {
    fail("Outro backup está em andamento. Tente novamente em alguns instantes.");
  }
  console.error("[settings] backup manual falhou", { executionId: result.executionId, error: result.error });
  fail("Falha ao executar o backup. Verifique os logs do servidor.");
}
