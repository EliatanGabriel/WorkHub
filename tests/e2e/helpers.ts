import { expect, Page } from "@playwright/test";
import path from "node:path";

export async function createProject(page: Page, name: string, identifier: string) {
  await page.goto("/projects/new");
  await page.getByTestId("project-name").fill(name);
  await page.locator('input[name="identifier"]').fill(identifier);
  await page.getByTestId("project-submit").click();
  await expect(page).toHaveURL(/\/projects\/.+/);
}

export async function createDemand(page: Page, title: string) {
  await page.goto("/demands/new");
  await page.getByTestId("demand-title").fill(title);
  await page.getByTestId("demand-submit").click();
  await expect(page).toHaveURL(/\/demands\/.+/);
}

export const fixtureFile = path.resolve("tests/e2e/fixtures/evidence.txt");
