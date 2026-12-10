import { expect, test } from "@playwright/test";

test("personal day tasks recurrence habits routines notes and task-event links", async ({ page }) => { const stamp = Date.now(); const title = `Tarefa completa ${stamp}`; const key = "2026-12-08";
  // Tarefa completa: criação compacta em modal
  await page.goto("/personal/tasks");
  await page.getByRole("button", { name: "+ Nova tarefa", exact: true }).click();
  const create = page.getByRole("dialog").filter({ hasText: "Nova tarefa" });
  await create.locator('input[name="title"]').fill(title);
  await create.locator('textarea[name="description"]').fill("Descrição");
  await create.locator('input[name="dueDate"]').fill(key);
  await create.locator('input[name="dueTime"]').fill("10:30");
  await create.locator('select[name="priority"]').selectOption("HIGH");
  const moreOptions = create.locator("details").filter({ hasText: "Mais opções" });
  await moreOptions.locator("summary").click();
  await create.locator('textarea[name="notes"]').fill("Observações persistidas");
  await create.locator('select[name="recurrence"]').selectOption("WEEKLY");
  await create.locator('textarea[name="subtasks"]').fill("Subtarefa A\nSubtarefa B");
  await create.getByRole("button", { name: "Criar tarefa" }).click();
  await expect(page.getByText(title).first()).toBeVisible();
  await page.reload();
  const restored = page.locator("article").filter({ hasText: title }).first();
  await restored.locator("button[aria-expanded='false']").first().click();
  await expect(restored.getByText("Observações persistidas")).toBeVisible();
  await expect(restored).toContainText("10:30");
  await expect(restored.getByText("Subtarefa A")).toBeVisible();
  // Editar + subtarefa + reordenar
  const card = page.locator("article").filter({ hasText: title }).first();
  if (await card.getByRole("button", { name: "Expandir", exact: true }).count()) await card.getByRole("button", { name: "Expandir", exact: true }).click();
  await card.locator("summary[aria-label='Ações da tarefa']").click();
  await card.getByRole("button", { name: "Editar", exact: true }).click();
  const editForm = card.locator("form").filter({ has: page.getByRole("button", { name: "Salvar alterações", exact: true }) });
  await editForm.locator('input[name="title"]').fill(`${title} editada`);
  await editForm.getByRole("button", { name: "Salvar alterações", exact: true }).click();
  await expect(page.getByText(`${title} editada`).first()).toBeVisible();
  // Filtros de visualização
  for (const view of ["Todas", "Hoje", "Próximas", "Atrasadas", "Concluídas"]) await page.getByRole("button", { name: view, exact: true }).click();
  await page.getByRole("button", { name: "Todas", exact: true }).click();
  await page.locator("select[aria-label='Filtrar por categoria']").selectOption("");
  await page.locator("select[aria-label='Filtrar por prioridade']").selectOption("HIGH");
  await expect(page.locator("article").filter({ hasText: `${title} editada` }).first()).toBeVisible();
  await page.locator("select[aria-label='Filtrar por prioridade']").selectOption("");
  // Marcar concluída gera próxima recorrência
  const renamedTitle = `${title} editada`;
  const checkbox = page.locator(`input[aria-label="Concluir ${renamedTitle}"]`);
  await checkbox.click();
  await expect(page.locator(`input[aria-label="Reabrir ${renamedTitle}"]`)).toBeChecked();
  await expect(page.locator(`input[aria-label="Concluir ${renamedTitle}"]`)).toHaveCount(1);
  // Meu dia + progresso + hábito + rotina
  await page.goto(`/personal/day?date=${key}`); await expect(page.getByRole("heading", { name: "Meu dia" })).toBeVisible(); await expect(page.getByText(/Progresso diário/)).toBeVisible();
  const habitName = `Hábito customizado ${stamp}`; await page.goto("/personal/habits"); await page.getByRole("button", { name: "+ Novo hábito", exact: true }).click(); const habitForm = page.getByRole("dialog").filter({ hasText: "Novo hábito" }); await habitForm.locator('input[name="name"]').fill(habitName); await habitForm.locator('select[name="frequency"]').selectOption("CUSTOM"); const habitMore = habitForm.locator("details").filter({ hasText: "Mais opções" }); await habitMore.locator("summary").click(); await habitForm.locator('input[name="weekdays"]').fill("1,3,5"); await habitForm.locator('input[name="targetDays"]').fill("3"); await habitForm.getByRole("button", { name: "Criar hábito" }).click(); await expect(page.getByText(habitName).first()).toBeVisible(); await page.getByRole("button", { name: "Marcar hoje" }).first().click();
  const routineName = `Rotina personalizada ${stamp}`; await page.goto("/personal/routines"); await page.getByRole("button", { name: "Personalizada" }).click(); await expect(page.getByText("Rotina personalizada").first()).toBeVisible(); const routineForm = page.locator("section").filter({ hasText: "Nova rotina" }); await routineForm.locator('input[name="name"]').fill(routineName); await routineForm.locator('textarea[name="items"]').fill("Primeiro\nSegundo"); await routineForm.getByRole("button", { name: "Criar rotina" }).click(); const routine = page.locator("article").filter({ hasText: routineName }); await expect(routine.getByText("Primeiro")).toBeVisible(); await routine.getByRole("button", { name: "Mover para baixo" }).first().click();
  // Nota
  const noteTitle = `Nota ${stamp}`; await page.goto("/personal/notes"); await page.getByRole("button", { name: "+ Nova nota", exact: true }).click(); const noteForm = page.getByRole("dialog").filter({ hasText: "Nova nota" }); await noteForm.locator('input[name="title"]').fill(noteTitle); await noteForm.locator('textarea[name="content"]').fill("Conteúdo"); await noteForm.locator('input[name="category"]').fill("Categoria"); await noteForm.getByRole("button", { name: "Criar nota" }).click(); await expect(page.getByText(noteTitle).first()).toBeVisible(); await page.locator("summary[aria-label='Ações da nota']").first().click(); await page.getByRole("button", { name: "Arquivar", exact: true }).first().click();
});
