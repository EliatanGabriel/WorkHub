import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

let service: typeof import("@/modules/settings/service");

beforeAll(async () => {
  freshTestDb("settings");
  await resetModules();
  service = await import("@/modules/settings/service");
});

afterAll(async () => {
  const { libsqlClient } = await import("@/lib/db/client");
  libsqlClient.close();
});

describe("settings service", () => {
  it("returns defaults when nothing is stored", async () => {
    expect(await service.getSettings()).toEqual(service.DEFAULT_SETTINGS);
  });

  it("persists each section independently", async () => {
    await service.setSettingsSection("profile", { name: "Eliatan", email: "eliatan@example.com", role: "PO" });
    await service.setSettingsSection("preferences", { theme: "dark", locale: "en" });
    await service.setSettingsSection("system", { defaultTaskSort: "priority_desc", weekStartsOn: "monday" });
    expect(await service.getSettings()).toEqual({
      profile: { name: "Eliatan", email: "eliatan@example.com", role: "PO" },
      preferences: { theme: "dark", locale: "en" },
      system: { defaultTaskSort: "priority_desc", weekStartsOn: "monday" },
      retentionPolicy: { enabled: true, retentionDays: 30, minBackups: 1 },
    });
  });

  it("keeps defaults for invalid stored values", async () => {
    const { db } = await import("@/lib/db/client");
    const { settings } = await import("@/lib/db/schema");
    const { eq } = await import("drizzle-orm");
    await db.update(settings).set({ value: { theme: "sepia" } }).where(eq(settings.key, "preferences"));
    expect((await service.getSettings()).preferences.theme).toBe("system");
  });
});
