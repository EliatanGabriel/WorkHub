import { expect, test } from "@playwright/test";

test("projects flow", async ({ page }) => {
  await page.goto("/projects/new");
  await page.getByTestId("project-name").fill("Projeto E2E");
  await page.locator('input[name="identifier"]').fill("E2E");
  await page.getByTestId("project-submit").click();
  await expect(page.getByRole("heading", { name: "Projeto E2E" })).toBeVisible();

  await page.getByRole("button", { name: "Editar" }).or(page.getByRole("link", { name: "Editar" })).first().click();
  await page.getByTestId("project-name").fill("Projeto E2E Editado");
  await page.getByTestId("project-submit").click();
  await expect(page.getByRole("heading", { name: "Projeto E2E Editado" })).toBeVisible();
});
