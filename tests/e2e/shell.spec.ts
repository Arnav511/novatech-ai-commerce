import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("S1 Q3 shell renders without overflow or serious axe violations", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("main").getByRole("heading", {
    level: 1, name: "Shopping platform",
  })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
});
