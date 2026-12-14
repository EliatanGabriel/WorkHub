import { expect, test } from "@playwright/test";

const dashboards = ["/dashboard", "/work", "/qa"] as const;

for (const [label, hour] of [
  ["Bom dia", 8],
  ["Boa tarde", 14],
  ["Boa noite", 20],
] as const) {
  test(`all dashboards greet Eliatan with "${label}" at ${hour}:00`, async ({ page }) => {
    await page.clock.install({ time: new Date(2026, 11, 9, hour, 0, 0, 0) });

    for (const route of dashboards) {
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.getByText(`${label}, Eliatan`).first()).toBeVisible();
    }
  });
}
