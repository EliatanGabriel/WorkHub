import { expect, test } from "@playwright/test";

test("project planning flow", async ({ page }) => {
  await page.goto("/projects/planning/new");
  await page.getByTestId("planning-project-name").fill("Planejamento E2E");
  await page.locator('input[name="identifier"]').fill("PLANEJAMENTO_E2E");
  await page.locator('textarea[name="problem"]').fill("Processos dispersos entre equipes.");
  await page.getByTestId("planning-project-submit").click();

  await expect(page).toHaveURL(/\/projects\/planning\/[^/]+$/);
  await expect(page.getByRole("heading", { name: "Planejamento E2E" })).toBeVisible();
  await expect(page.locator('textarea[name="problem"]')).toHaveValue("Processos dispersos entre equipes.");

  await page.getByRole("tab", { name: "Tecnologias" }).click();
  await page.locator('input[name="name"]').fill("Next.js");
  await page.getByRole("button", { name: "Adicionar tecnologia" }).click();
  await expect(page.getByRole("textbox", { name: "Nome Next.js" })).toBeVisible();

  await page.getByRole("tab", { name: "Cronograma" }).click();
  await page.getByRole("button", { name: "Carregar 10 etapas sugeridas" }).click();
  await page.getByRole("button", { name: "Adicionar etapas" }).click();
  await expect(
    page.getByRole("textbox", { name: "Nome da etapa Entrega, documentação e acompanhamento" }),
  ).toBeVisible();

  await page.reload();
  await page.getByRole("tab", { name: "Cronograma" }).click();
  await expect(
    page.getByRole("textbox", { name: "Nome da etapa Entrega, documentação e acompanhamento" }),
  ).toBeVisible();
});
