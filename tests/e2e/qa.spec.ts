import { expect, test } from "@playwright/test";
import { fixtureFile } from "./helpers";

test("qa flow creates bug from failed execution", async ({ page }) => {
  await page.goto("/projects/new");
  await page.getByTestId("project-name").fill("Projeto QA");
  await page.locator('input[name="identifier"]').fill("QA1");
  await page.getByTestId("project-submit").click();

  await page.goto("/qa/plans/new");
  await page.getByTestId("qa-name").fill("Plano E2E");
  await page.getByTestId("qa-submit").click();
  await expect(page.getByRole("heading", { name: "Plano E2E" })).toBeVisible();

  await page.getByTestId("suite-name").fill("Suite E2E");
  await page.getByTestId("suite-submit").click();
  await expect(page.locator('input[value="Suite E2E"]')).toBeVisible();

  await page.goto("/qa/cases/new");
  await page.getByTestId("qa-title").fill("Caso E2E");
  await page.locator('input[placeholder="Ação"]').fill("Fazer algo");
  await page.getByTestId("qa-submit").click();
  await expect(page.getByRole("heading", { name: /Caso E2E/ })).toBeVisible();

  await page.locator('a:has-text("Executar"), button:has-text("Executar")').first().click();
  await page.getByTestId("qa-submit").click();
  await expect(page.getByTestId("attachment-input")).toBeVisible();
  await page.getByTestId("attachment-input").setInputFiles(fixtureFile);
  await page.getByTestId("attachment-upload").click();
  await expect(page.getByText("evidence.txt")).toBeVisible();

  await page.goto("/qa/cases");
  await page.getByRole("link", { name: /QA\d*-TC-001|Caso E2E/ }).first().click();
  await page.locator('a:has-text("Executar"), button:has-text("Executar")').first().click();
  // select Reprovado in Resultado select (first combobox in form)
  await page.getByText('Resultado').locator('..').getByRole('combobox').click();
  await page.getByRole('option', { name: 'Reprovado' }).click();
  await page.getByTestId("qa-submit").click();
  await expect(page.getByRole("heading", { name: /Execução/ })).toBeVisible(); await expect(page.getByText("REPROVADO").first()).toBeVisible();

  await page.getByRole("button", { name: "Criar demanda BUG" }).click();
  await page.getByRole("button", { name: "Confirmar criação" }).click();
  // action may redirect to demand or show link; accept either
  await expect(page.getByText("Origem QA")).toBeVisible({ timeout: 10000 });
});
