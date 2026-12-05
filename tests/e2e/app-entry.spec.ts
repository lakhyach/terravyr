import { expect, test } from "@playwright/test";

test.describe("production app entry", () => {
  test("opens the original workspace sign-in instead of a demo page", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/signin/);
    await expect(page.getByLabel("Work email")).toBeVisible();
    await expect(page.getByRole("textbox", { name: /Password/ })).toBeVisible();
  });

  test("retires the portfolio demo route", async ({ page }) => {
    await page.goto("/demo");
    await expect(page).toHaveURL(/\/signin/);
    await expect(page.getByLabel("Work email")).toBeVisible();
  });
});
