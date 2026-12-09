import { expect, test } from "@playwright/test";

test("create, persist, attach, edit and delete an activity report", async ({ page }) => {
  const suffix = Date.now();
  const title = `Relatório E2E ${suffix}`;
  const updatedTitle = `${title} atualizado`;
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });

  await page.goto("/reports");
  await expect(page.getByRole("button", { name: "Novo relatório" })).toBeVisible();

  await page.getByRole("button", { name: "Novo relatório" }).click();
  await expect(page).toHaveURL(/\/reports\/records\/new$/);
  await page.getByLabel("Título").fill(title);
  await page.getByLabel("Categoria").selectOption("Pesquisa");
  await page.getByLabel("Data").fill("2026-12-09");
  await page.getByLabel("Descrição").fill("Conteúdo completo do relatório E2E.");
  await page.locator("#activity-report-attachments").setInputFiles({
    name: "relatorio.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Anexo do relatório E2E"),
  });
  await page.getByRole("button", { name: "Salvar relatório" }).click();

  await expect(page.getByRole("heading", { name: title, level: 2 })).toBeVisible();
  await expect(page.getByText("Conteúdo completo do relatório E2E.")).toBeVisible();
  await expect(page.getByRole("link", { name: "relatorio.txt" })).toBeVisible();
  await expect(page.getByText("Pesquisa").first()).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { name: title, level: 2 })).toBeVisible();
  await expect(page.getByRole("link", { name: "relatorio.txt" })).toBeVisible();

  await page.goto(`/reports?q=${encodeURIComponent(title)}&category=Pesquisa`);
  await expect(page.getByRole("link", { name: title })).toBeVisible();
  await page.goto(`/reports?q=${encodeURIComponent(title)}&category=Reunião`);
  await expect(page.getByRole("link", { name: title })).toHaveCount(0);

  await page.goto(`/reports?q=${encodeURIComponent(title)}&category=Pesquisa`);
  await page.getByRole("button", { name: "Editar" }).click();
  await expect(page).toHaveURL(/\/reports\/records\/[^/]+\/edit$/);
  await page.getByLabel("Título").fill(updatedTitle);
  await page.getByLabel("Descrição").fill("Conteúdo atualizado.");
  await page.getByRole("button", { name: "Salvar alterações" }).click();

  await expect(page.getByRole("heading", { name: updatedTitle, level: 2 })).toBeVisible();
  await expect(page.getByText("Conteúdo atualizado.")).toBeVisible();
  await expect(page.getByRole("link", { name: "relatorio.txt" })).toBeVisible();

  const reportUrl = page.url();
  await page.goto("/dashboard");
  const totalRow = page.locator("a").filter({ hasText: "Total de relatórios cadastrados" }).first();
  const monthRow = page.locator("a").filter({ hasText: "Relatórios criados neste mês" }).first();
  const lastActivityRow = page.locator("a").filter({ hasText: "Última atividade registrada" }).first();
  await expect(totalRow).toContainText("1");
  await expect(monthRow).toContainText("1");
  await expect(lastActivityRow).not.toContainText("—");
  await page.goto(reportUrl);

  await page.getByRole("button", { name: "Excluir" }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.getByRole("link", { name: updatedTitle })).toHaveCount(0);

  expect(errors, errors.join("\n")).toEqual([]);
});
