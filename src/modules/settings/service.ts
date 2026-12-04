import { eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";
import { preferencesSchema, profileSchema, systemSchema, retentionPolicySchema, type SettingsValues } from "@/lib/validations/settings";
import { z } from "zod";

export const DEFAULT_SETTINGS: SettingsValues = {
  profile: { name: "WorkHub", email: "", role: "" },
  preferences: { theme: "system", locale: "pt-BR" },
  system: { defaultTaskSort: "due_asc", weekStartsOn: "sunday" },
  retentionPolicy: {
    enabled: true,
    retentionDays: 30,
    minBackups: 1,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function getSettings(): Promise<SettingsValues> {
  const rows = await db.select().from(settings);
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const profile = stored.get("profile");
  const preferences = stored.get("preferences");
  const systemValues = stored.get("system");
  const retentionPolicyValue = stored.get("retentionPolicy");
  const parsedProfile = profileSchema.safeParse({ ...DEFAULT_SETTINGS.profile, ...(isRecord(profile) ? profile : {}) });
  const parsedPreferences = preferencesSchema.safeParse({ ...DEFAULT_SETTINGS.preferences, ...(isRecord(preferences) ? preferences : {}) });
  const parsedSystem = systemSchema.safeParse({ ...DEFAULT_SETTINGS.system, ...(isRecord(systemValues) ? systemValues : {}) });
  const parsedRetention = retentionPolicySchema.safeParse({ ...DEFAULT_SETTINGS.retentionPolicy, ...(isRecord(retentionPolicyValue) ? retentionPolicyValue : {}) });
  return {
    profile: parsedProfile.success ? parsedProfile.data : DEFAULT_SETTINGS.profile,
    preferences: parsedPreferences.success ? parsedPreferences.data : DEFAULT_SETTINGS.preferences,
    system: parsedSystem.success ? parsedSystem.data : DEFAULT_SETTINGS.system,
    retentionPolicy: parsedRetention.success ? parsedRetention.data : DEFAULT_SETTINGS.retentionPolicy,
  };
}

/** Lê uma seção arbitrária de configuração sem exigir que ela faça parte de SettingsValues. */
export async function getSettingsSection(key: string): Promise<unknown> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return row?.value ?? null;
}

export async function setSettingsSection<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
  const updatedAt = new Date();
  await db.insert(settings).values({ key, value, updatedAt })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt } });
}

/** Grava uma seção arbitrária de configuração (ex.: notifications, dashboard). */
export async function setRawSettingsSection(key: string, value: unknown) {
  const updatedAt = new Date();
  await db.insert(settings).values({ key, value, updatedAt })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt } });
}

export async function setRetentionPolicy(values: z.infer<typeof retentionPolicySchema>) {
  const updatedAt = new Date();
  await db.insert(settings).values({ key: "retentionPolicy", value: JSON.stringify(values), updatedAt })
    .onConflictDoUpdate({ target: settings.key, set: { value: JSON.stringify(values), updatedAt } });
}
