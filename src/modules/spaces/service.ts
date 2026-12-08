import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { spaceSettings } from "@/lib/db/schema";
import { SPACES, isSpaceId, type SpaceId } from "@/lib/spaces";

export type SpacePreferences = {
  displayName: string;
  accentColor: string;
  icon: string;
  density: "comfortable" | "compact";
  language: "pt-BR" | "en";
  weekStartsOn: "sunday" | "monday" | "saturday";
  defaultView: "day" | "week" | "month" | "year" | "agenda";
  showCompleted: boolean;
  showWeekends: boolean;
  currency: string;
  timeZone: string;
  notifications: boolean;
};

export function defaultSpacePreferences(spaceId: SpaceId): SpacePreferences {
  return {
    displayName: SPACES[spaceId].name,
    accentColor: SPACES[spaceId].color,
    icon: SPACES[spaceId].icon,
    density: "comfortable",
    language: "pt-BR",
    weekStartsOn: "sunday",
    defaultView: "month",
    showCompleted: true,
    showWeekends: true,
    currency: "BRL",
    timeZone: "America/Sao_Paulo",
    notifications: true,
  };
}

function validSpace(spaceId: string): SpaceId { if (!isSpaceId(spaceId)) throw new Error("Espaço inválido"); return spaceId; }
function normalize(spaceId: SpaceId, value: unknown): SpacePreferences {
  const defaults = defaultSpacePreferences(spaceId); const raw = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return { ...defaults, ...raw, accentColor: typeof raw.accentColor === "string" && /^#[0-9A-Fa-f]{6}$/.test(raw.accentColor) ? raw.accentColor : defaults.accentColor } as SpacePreferences;
}

export async function getSpacePreferences(spaceId: string): Promise<SpacePreferences> { const id = validSpace(spaceId); const [row] = await db.select().from(spaceSettings).where(and(eq(spaceSettings.spaceId, id), eq(spaceSettings.key, "preferences"))).limit(1); return normalize(id, row?.value); }
export async function saveSpacePreferences(spaceId: string, patch: Partial<SpacePreferences>): Promise<SpacePreferences> { const id = validSpace(spaceId); const current = await getSpacePreferences(id); const next = normalize(id, { ...current, ...patch }); await db.insert(spaceSettings).values({ spaceId: id, key: "preferences", value: next, updatedAt: new Date() }).onConflictDoUpdate({ target: [spaceSettings.spaceId, spaceSettings.key], set: { value: next, updatedAt: new Date() } }); return next; }
export async function getSpaceSetting(spaceId: string, key: string): Promise<unknown> { const id = validSpace(spaceId); const [row] = await db.select().from(spaceSettings).where(and(eq(spaceSettings.spaceId, id), eq(spaceSettings.key, key))).limit(1); return row?.value ?? null; }
export async function setSpaceSetting(spaceId: string, key: string, value: unknown): Promise<void> { const id = validSpace(spaceId); await db.insert(spaceSettings).values({ spaceId: id, key, value, updatedAt: new Date() }).onConflictDoUpdate({ target: [spaceSettings.spaceId, spaceSettings.key], set: { value, updatedAt: new Date() } }); }
