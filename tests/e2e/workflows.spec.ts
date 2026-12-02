import { expect, test } from "@playwright/test";

test("workflows: create, filter, reorder, edit and delete stages", async ({ page }) => {
  await page.goto("/projects/new");
  await page.getByTestId("project-name").fill("Projeto Workflow");
  await page.locator('input[name="identifier"]').fill("WKF");
  await page.getByTestId("project-submit").click();

  await page.goto("/workflows");
  await expect(page.getByRole("heading", { name: "Workflows" })).toBeVisible();
  await expect(page.getByText("Nenhuma etapa configurada")).toBeVisible();

  const stageCard = (name: string) =>
    page.locator('[data-testid^="workflow-stage-"]').filter({ hasText: name });

  async function openCreate() {
    await page.getByRole("button", { name: "Nova etapa" }).first().click();
  }

  // Etapa global de demandas
  await openCreate();
  await page.getByTestId("workflow-name").fill("Triagem");
  await page.getByTestId("workflow-submit").click();
  await expect(stageCard("Triagem")).toBeVisible();

  // Segunda etapa global, marcada como final
  await openCreate();
  await page.getByTestId("workflow-name").fill("Aprovado");
  await page.getByTestId("workflow-final").check();
  await page.getByTestId("workflow-submit").click();
  await expect(stageCard("Aprovado")).toBeVisible();
  await expect(stageCard("Aprovado").getByText("Final")).toBeVisible();

  // Nome duplicado no mesmo fluxo é bloqueado
  await openCreate();
  await page.getByTestId("workflow-name").fill("Aprovado");
  await page.getByTestId("workflow-submit").click();
  await expect(page.getByText("Já existe uma etapa com esse nome neste fluxo.")).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();

  // Etapa vinculada ao projeto
  await openCreate();
  await page.getByTestId("workflow-scope").click();
  await page.getByRole("option", { name: "Projeto Workflow" }).click();
  await page.getByTestId("workflow-name").fill("Revisão do projeto");
  await page.getByTestId("workflow-submit").click();
  await expect(stageCard("Revisão do projeto")).toBeVisible();

  // Etapa global de tarefas
  await openCreate();
  await page.getByTestId("workflow-entity").click();
  await page.getByRole("option", { name: "Tarefas" }).click();
  await page.getByTestId("workflow-name").fill("Validação");
  await page.getByTestId("workflow-submit").click();
  await expect(stageCard("Validação")).toBeVisible();

  // Filtro por tipo separa demandas e tarefas
  await page.getByRole("button", { name: /^Tarefas/ }).click();
  await expect(stageCard("Validação")).toBeVisible();
  await expect(stageCard("Aprovado")).toHaveCount(0);
  await page.getByRole("button", { name: /^Demandas e tarefas/ }).click();

  // Filtro de escopo: globais não exibem etapas de projeto
  await page.getByRole("button", { name: /^Globais/ }).click();
  await expect(stageCard("Aprovado")).toBeVisible();
  await expect(stageCard("Revisão do projeto")).toHaveCount(0);

  // Projeto selecionado mostra etapas próprias + globais
  await page.getByRole("button", { name: /^Por projeto/ }).click();
  await page.getByLabel("Selecionar projeto").selectOption({ label: "Projeto Workflow" });
  await expect(stageCard("Revisão do projeto")).toBeVisible();
  await expect(stageCard("Aprovado")).toBeVisible();

  await page.getByRole("button", { name: /^Todos/ }).click();

  // Reordenação com persistência
  await page.getByRole("button", { name: "Mover Aprovado para a esquerda" }).click();
  await expect(page.locator('[data-testid^="workflow-stage-"]').first()).toContainText("Aprovado");
  await page.reload();
  await expect(page.locator('[data-testid^="workflow-stage-"]').first()).toContainText("Aprovado");

  // Edição
  await page.getByRole("button", { name: "Editar etapa Triagem" }).click();
  await page.getByTestId("workflow-name").fill("Em triagem");
  await page.getByTestId("workflow-submit").click();
  await expect(stageCard("Em triagem")).toBeVisible();
  await expect(page.getByText("Triagem", { exact: true })).toHaveCount(0);

  // Exclusão com confirmação
  await page.getByRole("button", { name: "Excluir etapa Em triagem" }).click();
  await expect(page.getByRole("heading", { name: "Excluir etapa" })).toBeVisible();
  await page.getByRole("button", { name: "Excluir etapa", exact: true }).click();
  await expect(stageCard("Em triagem")).toHaveCount(0);
  await page.reload();
  await expect(stageCard("Em triagem")).toHaveCount(0);
});
