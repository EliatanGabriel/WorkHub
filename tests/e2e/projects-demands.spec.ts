import { expect, test } from "@playwright/test";
import { fixtureFile } from "./helpers";

test("projects and demands flow", async ({ page }) => {
  await page.goto("/projects/new");
  await page.getByTestId("project-name").fill("Projeto E2E");
  await page.locator('input[name="identifier"]').fill("E2E");
  await page.getByTestId("project-submit").click();
  await expect(page.getByRole("heading", { name: "Projeto E2E" })).toBeVisible();

  await page.getByRole("button", { name: "Editar" }).or(page.getByRole("link", { name: "Editar" })).first().click();
  await page.getByTestId("project-name").fill("Projeto E2E Editado");
  await page.getByTestId("project-submit").click();
  await expect(page.getByRole("heading", { name: "Projeto E2E Editado" })).toBeVisible();

  await page.goto("/demands/new");
  await page.getByTestId("demand-title").fill("Demanda E2E");
  await page.getByTestId("demand-submit").click();
  await expect(page.getByRole("heading", { name: "Demanda E2E" })).toBeVisible();

  await page.locator('input[name="title"]').last().fill("Item checklist");
  await page.getByRole("button", { name: "Adicionar" }).click();
  await expect(page.getByText("Item checklist")).toBeVisible();
  await page.locator('button[title="Marcar/desmarcar"]').first().click();

  await page.getByTestId("attachment-input").setInputFiles(fixtureFile);
  await page.getByTestId("attachment-upload").click();
  await expect(page.getByText("evidence.txt")).toBeVisible();
  const href = await page.getByRole("link", { name: "evidence.txt" }).getAttribute("href");
  const resp = await page.request.get(href!);
  expect(resp.ok()).toBeTruthy();
  expect((await resp.body()).toString()).toContain("evidence-content");

  await page.getByRole("button", { name: "Editar" }).or(page.getByRole("link", { name: "Editar" })).first().click();
  await page.getByTestId("demand-submit").click();
  await expect(page.getByText("Histórico")).toBeVisible();

  await page.goto("/demands");
  await expect(page.getByText("Demanda E2E")).toBeVisible();
  const card = page.locator('[data-testid^="demand-card-"]', { hasText: "Demanda E2E" }).first();
  const target = page.getByTestId("kanban-col-EM_ANDAMENTO");
  await card.dragTo(target);
  await expect(target.getByText("Demanda E2E")).toBeVisible();
});
