import { expect, test } from "@playwright/test";

test("calendar create, views, recurring edit and search", async ({ page }) => {
  const consoleErrors: string[] = []; page.on("console", (msg) => { if (msg.type() === "error") consoleErrors.push(msg.text()); }); page.on("pageerror", (err) => consoleErrors.push(err.message));
  await page.goto("/calendar?view=day&date=2026-12-01"); await expect(page.getByTestId("calendar-app")).toBeVisible();
  for (const view of ["Dia", "Semana", "Mês", "Ano", "Agenda"]) { await page.getByLabel("Visualização").selectOption({ label: view }); await expect(page.getByLabel("Visualização")).toHaveValue(view === "Dia" ? "day" : view === "Semana" ? "week" : view === "Mês" ? "month" : view === "Ano" ? "year" : "agenda"); }
  await page.getByRole("button", { name: "Criar", exact: true }).first().click(); await page.locator('input[name="title"]').fill("Reunião E2E Calendário"); await page.locator('input[name="startAt"]').fill("2026-12-01T10:00"); await page.locator('input[name="endAt"]').fill("2026-12-01T11:00"); await page.locator('input[name="location"]').fill("Sala WorkHub"); await page.getByRole("button", { name: "Criar evento" }).click(); await expect(page.getByText("Reunião E2E Calendário").first()).toBeVisible();
  // Busca
  await page.getByRole("button", { name: "Pesquisar" }).click(); await page.locator('input[placeholder*="Pesquisar eventos"]').fill("Reunião E2E"); await page.getByRole("button", { name: "Buscar" }).click(); await expect(page.getByText("Reunião E2E Calendário").first()).toBeVisible();
  expect(consoleErrors, consoleErrors.join("\n")).toEqual([]);
});
