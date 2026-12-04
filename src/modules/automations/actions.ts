"use server";

import { revalidatePath } from "next/cache";
import { assertAccess } from "@/lib/security/access";
import { runAutomationById, saveAutomationSettings, toggleAutomation } from "./service";
import type { AutomationActionResult } from "./types";

export async function runAutomationAction(id: string): Promise<AutomationActionResult> {
  await assertAccess();
  if (!id) return { ok: false, runId: "", message: "Automação inválida" };
  try {
    const outcome = await runAutomationById(id, "MANUAL");
    revalidatePath("/settings");
    return { ok: outcome.ok, runId: outcome.runId, message: outcome.message };
  } catch (err) {
    revalidatePath("/settings");
    return { ok: false, runId: "", message: err instanceof Error ? err.message : "Falha ao executar automação" };
  }
}

export async function saveAutomationSettingsAction(formData: FormData): Promise<void> {
  await assertAccess();
  await saveAutomationSettings({
    enabledByDefault: formData.get("enabledByDefault") === "on",
    canRunInServerlessCron: formData.get("canRunInServerlessCron") === "on",
  });
  revalidatePath("/settings");
}

export async function toggleAutomationAction(id: string, enabled: boolean): Promise<AutomationActionResult> {
  await assertAccess();
  if (!id) return { ok: false, runId: "", message: "Automação inválida" };
  try {
    const automation = await toggleAutomation(id, enabled);
    revalidatePath("/settings");
    if (!automation) return { ok: false, runId: "", message: "Automação não encontrada" };
    return { ok: true, runId: "", message: automation.enabled ? "Automação ativada" : "Automação desativada" };
  } catch (err) {
    revalidatePath("/settings");
    return { ok: false, runId: "", message: err instanceof Error ? err.message : "Falha ao alterar automação" };
  }
}
