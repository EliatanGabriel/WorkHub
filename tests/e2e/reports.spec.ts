import { expect, test } from "@playwright/test";
import fs from "node:fs";

test("reports filters and csv export", async ({ page }) => {
  await page.goto("/projects/new");
  await page.getByTestId("project-name").fill("Projeto Rel");
  await page.locator('input[name="identifier"]').fill("REL");
  await page.getByTestId("project-submit").click();

  await page.goto("/demands/new");
  await page.getByTestId("demand-title").fill("Demanda Rel");
  await page.getByTestId("demand-submit").click();

  await page.goto("/reports/analytics");
  await expect(page.getByText("Taxa aprovação QA")).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByTestId("filter-from").fill("2026-01-01");
  await expect(page).toHaveURL(/from=2026-01-01/);

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Exportar CSV" }).first().click()]);
  const file = await download.path();
  const content = fs.readFileSync(file!, "utf8");
  expect(content).toContain("Seção");
  expect(content).toContain("Projetos");

  await page.getByTestId("filter-clear").click();
  await expect(page).not.toHaveURL(/from=/);
});
