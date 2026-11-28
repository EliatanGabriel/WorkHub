import { expect, test } from "@playwright/test";

test("organization flow", async ({ page }) => {
  await page.goto("/tasks");
  await page.getByTestId("category-name").fill("Categoria E2E");
  await page.getByTestId("category-submit").click();
  await expect(page.locator('input[value="Categoria E2E"]')).toBeVisible();

  await page.goto("/tasks/new");
  await expect(page.locator('input[name="title"]')).toBeVisible();
  await page.locator('input[name="title"]').fill("Tarefa E2E");
  await page.getByTestId("task-submit").click();
  await expect(page.getByRole("heading", { name: "Tarefa E2E" })).toBeVisible();

  await page.goto("/tasks");
  await page.getByRole("button", { name: "Concluir" }).first().click();
  await expect(page.getByText("CONCLUIDA").first()).toBeVisible();

  await page.goto("/calendar/new");
  await page.getByTestId("event-title").fill("Evento E2E");
  await page.locator('input[name="startAt"]').fill("2026-12-01T10:00");
  await page.getByTestId("event-submit").click();
  await page.goto("/calendar?view=month&date=2026-12-01");
  await expect(page.getByText("Evento E2E")).toBeVisible();

  await page.goto("/knowledge/new");
  await page.locator('input[name="title"]').fill("Nota E2E");
  await page.locator('textarea[name="content"]').fill("# Conteudo");
  await page.getByTestId("note-submit").click();
  await expect(page.getByRole("heading", { name: "Nota E2E" })).toBeVisible();
  await page.getByRole("button", { name: "Favorito" }).click();
  await expect(page.getByRole("button", { name: "Favorito" })).toBeVisible();
});
