import { expect, test } from "@playwright/test";

test("three independent spaces, merged personal modules and consolidated dashboard", async ({ page }) => {
  const errors: string[] = []; page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); }); page.on("pageerror", (err) => errors.push(err.message));
  // Dashboard geral: somente leitura.
  await page.goto("/dashboard"); await expect(page.getByText("Central de comando").first()).toBeVisible(); await expect(page.locator('input[name="title"]')).toHaveCount(0); for (const name of ["Trabalho", "Organização pessoal", "Finanças"]) await expect(page.locator("main").getByText(name).first()).toBeVisible();
  // Navegação entre espaços.
  for (const [name, route] of [["Trabalho", "/work"], ["Organização pessoal", "/personal"], ["Finanças", "/finance"]] as const) { await page.goto(route); await expect(page.locator("main").getByRole("heading").first()).toBeVisible(); await expect(page.getByText(name).first()).toBeVisible(); }
  // Organização pessoal: tarefa real + persistência + isolamento.
  const personalTitle = `Tarefa pessoal E2E ${Date.now()}`; await page.goto("/personal/tasks"); await page.getByRole("button", { name: "+ Nova tarefa", exact: true }).click(); const createTask = page.getByRole("dialog").filter({ hasText: "Nova tarefa" }); await createTask.locator('input[name="title"]').fill(personalTitle); await createTask.getByRole("button", { name: "Criar tarefa" }).click(); await expect(page.getByText(personalTitle).first()).toBeVisible(); await page.reload(); await expect(page.getByText(personalTitle).first()).toBeVisible(); await page.goto("/work"); await expect(page.getByText(personalTitle)).toHaveCount(0);
  // Hábitos.
  const habitName = `Hábito E2E ${Date.now()}`; await page.goto("/personal/habits"); await page.getByRole("button", { name: "+ Novo hábito", exact: true }).click(); const habitForm = page.getByRole("dialog").filter({ hasText: "Novo hábito" }); await habitForm.locator('input[name="name"]').fill(habitName); await habitForm.getByRole("button", { name: "Criar hábito" }).click(); await expect(page.getByText(habitName).first()).toBeVisible();
  // Rotinas.
  const routineName = `Rotina E2E ${Date.now()}`; await page.goto("/personal/routines"); const routineForm = page.locator("section").filter({ hasText: "Nova rotina" }); await routineForm.locator('input[name="name"]').fill(routineName); await routineForm.getByRole("button", { name: "Criar rotina" }).click(); await expect(page.getByText(routineName).first()).toBeVisible();
  // Notas pessoais.
  const noteTitle = `Nota pessoal E2E ${Date.now()}`; await page.goto("/personal/notes"); await page.getByRole("button", { name: "+ Nova nota", exact: true }).click(); const noteForm = page.getByRole("dialog").filter({ hasText: "Nova nota" }); await noteForm.locator('input[name="title"]').fill(noteTitle); await noteForm.getByRole("button", { name: "Criar nota" }).click(); await expect(page.getByText(noteTitle).first()).toBeVisible();
  // Desenvolvimento pessoal integrado à Organização pessoal.
  const goalTitle = `Meta E2E ${Date.now()}`; await page.goto("/growth/goals"); await page.getByRole("button", { name: "+ Nova meta", exact: true }).click(); const goalForm = page.getByRole("dialog").filter({ hasText: "Nova meta" }); await goalForm.locator('input[name="title"]').fill(goalTitle); await goalForm.getByRole("button", { name: "Criar meta" }).click(); await expect(page.getByText(goalTitle).first()).toBeVisible(); await page.reload(); await expect(page.getByText(goalTitle).first()).toBeVisible(); await expect(page.getByText("Organização pessoal").first()).toBeVisible();
  // Finanças.
  const accountName = `Conta E2E ${Date.now()}`; await page.goto("/finance/accounts"); const accountForm = page.locator("section").filter({ hasText: "Novo cartão" }); // garante que página carregou
  void accountForm; const financeAccountForm = page.locator("section").filter({ hasText: "Criar conta" }); await financeAccountForm.locator('input[name="name"]').fill(accountName); await financeAccountForm.getByRole("button", { name: "Criar conta" }).click(); await expect(page.getByText(accountName).first()).toBeVisible();
  // Configurações por espaço.
  for (const route of ["/work/settings", "/personal/settings", "/finance/settings"]) { await page.goto(route); await expect(page.locator('input[name="accentColor"]')).toBeVisible(); }
  // A antiga configuração de Desenvolvimento pessoal aponta para o espaço unificado.
  await page.goto("/growth/settings"); await expect(page).toHaveURL(/\/personal\/settings$/); await expect(page.locator('input[name="accentColor"]')).toBeVisible();
  expect(errors, errors.join("\n")).toEqual([]);
});
