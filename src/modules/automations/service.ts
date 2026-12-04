import { and, desc, eq, isNull, lte, or } from "drizzle-orm";
import { db } from "@/lib/db/client";
import {
  automations,
  automationRuns,
  type AutomationConfig,
  type AutomationRunStatus,
  type AutomationTrigger,
} from "@/lib/db/schema";
import { automationHandlers } from "./handlers";
import { getSettingsSection, setRawSettingsSection } from "@/modules/settings/service";
import { automationSettingsSchema } from "@/lib/validations/workhub2";
import {
  buildDedupeKey,
  clampIntervalMinutes,
  DEFAULT_AUTOMATIONS,
  isAutomationTrigger,
  nextRunDate,
} from "./rules";
import type { AutomationRunOutcome } from "./types";

export { automationHandlers } from "./handlers";
export { DEFAULT_AUTOMATIONS } from "./rules";

export type AutomationSaveInput = {
  name?: string;
  trigger?: AutomationTrigger;
  enabled?: boolean;
  intervalMinutes?: number;
  config?: AutomationConfig;
  nextRunAt?: Date | null;
};

export async function getAutomationSettings() {
  const stored = await getSettingsSection("automations");
  const parsed = automationSettingsSchema.safeParse(stored ?? {});
  return parsed.success ? parsed.data : automationSettingsSchema.parse({});
}

export async function saveAutomationSettings(input: { enabledByDefault: boolean; canRunInServerlessCron: boolean }) {
  const data = automationSettingsSchema.parse(input);
  await setRawSettingsSection("automations", data);
  return data;
}

/** O scheduler é habilitado por env OU pela configuração persistida. */
export async function isAutomationSchedulerEnabled() {
  const flag = (process.env.WORKHUB_AUTOMATIONS_ENABLED ?? "").trim().toLowerCase();
  if (["1", "true", "yes"].includes(flag)) return true;
  try {
    const settings = await getAutomationSettings();
    return settings.enabledByDefault;
  } catch {
    return false;
  }
}

export async function listAutomations() {
  const existing = await db.select().from(automations);
  if (existing.length) return existing;
  const now = new Date();
  await db.insert(automations).values(DEFAULT_AUTOMATIONS.map((automation) => ({
    ...automation,
    id: crypto.randomUUID(),
    nextRunAt: automation.trigger === "CI" ? null : now,
    lastRunAt: null,
    lastStatus: null,
    createdAt: now,
    updatedAt: now,
  }))).onConflictDoNothing({ target: automations.key });
  return db.select().from(automations);
}

export async function saveAutomation(id: string, input: AutomationSaveInput) {
  const patch: Partial<typeof automations.$inferInsert> = { updatedAt: new Date() };
  if (typeof input.name === "string" && input.name.trim()) patch.name = input.name.trim();
  if (isAutomationTrigger(input.trigger)) patch.trigger = input.trigger;
  if (typeof input.enabled === "boolean") patch.enabled = input.enabled;
  if (input.intervalMinutes !== undefined) patch.intervalMinutes = clampIntervalMinutes(input.intervalMinutes);
  if (input.config && typeof input.config === "object" && !Array.isArray(input.config)) patch.config = input.config;
  if (input.nextRunAt !== undefined) patch.nextRunAt = input.nextRunAt;
  const [updated] = await db.update(automations).set(patch).where(eq(automations.id, id)).returning();
  return updated ?? null;
}

export async function toggleAutomation(id: string, enabled: boolean) {
  return saveAutomation(id, { enabled });
}

export async function listAutomationRuns(options: { limit?: number; automationId?: string } = {}) {
  const requested = Number(options.limit ?? 50);
  const limit = Number.isFinite(requested) ? Math.min(Math.max(Math.floor(requested), 1), 200) : 50;
  return db.select({ run: automationRuns, automationName: automations.name })
    .from(automationRuns)
    .leftJoin(automations, eq(automationRuns.automationId, automations.id))
    .where(options.automationId ? eq(automationRuns.automationId, options.automationId) : undefined)
    .orderBy(desc(automationRuns.createdAt))
    .limit(limit);
}

export async function runAutomationById(id: string, trigger: AutomationTrigger = "MANUAL"): Promise<AutomationRunOutcome> {
  const [automation] = await db.select().from(automations).where(eq(automations.id, id)).limit(1);
  if (!automation) {
    return { ok: false, runId: "", status: "FALHA", message: "Automação não encontrada", skipped: false };
  }
  const startedAt = new Date();
  const dedupeKey = buildDedupeKey({
    key: automation.key,
    trigger,
    intervalMinutes: automation.intervalMinutes,
  }, startedAt);
  const runId = crypto.randomUUID();
  const [reserved] = await db.insert(automationRuns).values({
    id: runId,
    automationId: automation.id,
    trigger,
    status: "SUCESSO",
    startedAt,
    finishedAt: startedAt,
    itemsAffected: 0,
    summary: {},
    error: null,
    dedupeKey,
  }).onConflictDoNothing({ target: automationRuns.dedupeKey }).returning({ id: automationRuns.id });
  if (!reserved) {
    const [existing] = dedupeKey
      ? await db.select({ id: automationRuns.id })
        .from(automationRuns)
        .where(eq(automationRuns.dedupeKey, dedupeKey))
        .limit(1)
      : [];
    return {
      ok: true,
      runId: existing?.id ?? "",
      status: "SUCESSO",
      message: "Execução deduplicada para este intervalo",
      skipped: true,
    };
  }
  let status: AutomationRunStatus = "SUCESSO";
  let itemsAffected = 0;
  let summary: AutomationConfig = {};
  let error: string | null = null;
  try {
    const handler = automationHandlers[automation.type];
    if (!handler) throw new Error(`Handler não registrado para ${automation.type}`);
    const result = await handler({
      automation: {
        id: automation.id,
        key: automation.key,
        type: automation.type,
        trigger,
        intervalMinutes: automation.intervalMinutes,
        config: automation.config ?? {},
      },
      config: automation.config ?? {},
      trigger,
      now: startedAt,
    });
    itemsAffected = result.itemsAffected;
    summary = result.summary;
  } catch (err) {
    status = "FALHA";
    error = err instanceof Error ? err.message : String(err);
    summary = { error };
  }
  const finishedAt = new Date();
  await db.update(automationRuns).set({ status, finishedAt, itemsAffected, summary, error })
    .where(eq(automationRuns.id, runId));
  await db.update(automations).set({
    lastRunAt: finishedAt,
    lastStatus: status,
    nextRunAt: nextRunDate(finishedAt, automation.intervalMinutes),
    updatedAt: finishedAt,
  }).where(eq(automations.id, automation.id));
  return {
    ok: status === "SUCESSO",
    runId,
    status,
    message: status === "SUCESSO" ? `Execução concluída: ${itemsAffected} item(ns)` : `Falha na execução: ${error}`,
    skipped: false,
  };
}

export async function runDueAutomations(trigger: AutomationTrigger): Promise<AutomationRunOutcome[]> {
  await listAutomations();
  const now = new Date();
  const conditions = [eq(automations.enabled, true), eq(automations.trigger, trigger)];
  if (trigger !== "CI") {
    const dueCondition = or(isNull(automations.nextRunAt), lte(automations.nextRunAt, now));
    if (dueCondition) conditions.push(dueCondition);
  }
  const due = await db.select().from(automations).where(and(...conditions));
  const outcomes: AutomationRunOutcome[] = [];
  for (const automation of due) {
    outcomes.push(await runAutomationById(automation.id, trigger));
  }
  return outcomes;
}
