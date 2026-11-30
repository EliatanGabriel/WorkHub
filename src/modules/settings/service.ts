import { db } from "@/lib/db/client";
import { settings } from "@/lib/db/schema";
import { preferencesSchema, profileSchema, systemSchema, type SettingsValues } from "@/lib/validations/settings";

export const DEFAULT_SETTINGS: SettingsValues = {
  profile: { name: "WorkHub", email: "", role: "" },
  preferences: { theme: "system" },
  system: { defaultTaskSort: "due_asc", weekStartsOn: "sunday" },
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
  const parsedProfile = profileSchema.safeParse({ ...DEFAULT_SETTINGS.profile, ...(isRecord(profile) ? profile : {}) });
  const parsedPreferences = preferencesSchema.safeParse({ ...DEFAULT_SETTINGS.preferences, ...(isRecord(preferences) ? preferences : {}) });
  const parsedSystem = systemSchema.safeParse({ ...DEFAULT_SETTINGS.system, ...(isRecord(systemValues) ? systemValues : {}) });
  return {
    profile: parsedProfile.success ? parsedProfile.data : DEFAULT_SETTINGS.profile,
    preferences: parsedPreferences.success ? parsedPreferences.data : DEFAULT_SETTINGS.preferences,
    system: parsedSystem.success ? parsedSystem.data : DEFAULT_SETTINGS.system,
  };
}

export async function setSettingsSection<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
  const updatedAt = new Date();
  await db.insert(settings).values({ key, value, updatedAt })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt } });
}
