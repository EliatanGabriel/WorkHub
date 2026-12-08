import { expect, test } from "@playwright/test";

test("drag and resize timed event persists", async ({ page }) => {
  await page.goto("/calendar?view=day&date=2026-12-01"); await page.getByRole("button", { name: "Criar", exact: true }).first().click(); await page.locator('input[name="title"]').fill("Arrastar E2E"); await page.locator('input[name="startAt"]').fill("2026-12-01T10:00"); await page.locator('input[name="endAt"]').fill("2026-12-01T11:00"); await page.getByRole("button", { name: "Criar evento" }).click(); await expect(page.getByText("Arrastar E2E").first()).toBeVisible(); await page.getByLabel("Visualização").selectOption("day");
  const eventButton = page.locator('button[title="Arrastar E2E"]').first(); await expect(eventButton).toBeVisible(); await eventButton.scrollIntoViewIfNeeded();
  // Arrastar move +1h
  let box = await eventButton.boundingBox(); expect(box).toBeTruthy(); if (!box) return; await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 52, { steps: 4 }); let patchResponse = page.waitForResponse((res) => res.request().method() === "PATCH"); await page.mouse.up(); await patchResponse; await expect(eventButton).toContainText("11:00");
  // Resize +1h
  const eventRoot = eventButton.locator("xpath=.."); const handle = eventRoot.locator(".cursor-ns-resize").last(); await handle.scrollIntoViewIfNeeded(); box = await handle.boundingBox(); expect(box).toBeTruthy(); if (!box) return; await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 52, { steps: 4 }); patchResponse = page.waitForResponse((res) => res.request().method() === "PATCH"); await page.mouse.up(); await patchResponse;
  await page.reload(); const persisted = await page.locator('button[title="Arrastar E2E"]').first().innerText(); expect(persisted).toContain("11:00"); expect(persisted).toContain("Arrastar E2E");
});
