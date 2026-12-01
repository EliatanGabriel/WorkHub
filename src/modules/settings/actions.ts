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
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/cron/backup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    if (res.ok) {
      await logActivity({ action: "backup.manual.triggered", entityType: "system", entityId: "manual" });
    }
  } catch {
    // Silently fail - the cron endpoint handles errors internally
  }
  revalidatePath("/settings");
  redirect("/settings?saved=" + encodeURIComponent("Backup solicitado"));
}
