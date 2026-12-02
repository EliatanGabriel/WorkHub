import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
] as const;

const routes = ["/dashboard", "/projects", "/demands", "/qa", "/tasks", "/calendar", "/knowledge", "/reports", "/workflows", "/gantt"];

for (const vp of viewports) {
  test(`responsive audit ${vp.name}`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator("main, [data-slot='sidebar-inset']").first()).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      expect(overflow, `overflow ${route} ${vp.name}`).toBeFalsy();
    }
  });
}
