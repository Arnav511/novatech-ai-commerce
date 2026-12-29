import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("S1 Q3 responsive storefront, search, production and keyboard", async ({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Your Setup");
  await expect(page.locator(".dev")).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await expect(page.locator(".home .tile")).toHaveCount(5);
  await expect(page.locator(".scene")).toHaveCSS("animation-name","none");
  await page.locator(".shop").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#shop-menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".shop")).toBeFocused();
  await page.getByRole("button",{name:"Audio",exact:true}).click();
  await expect(page.locator("h1")).toContainText("Every Beat");
  await page.locator("#hero-input").fill("Mice");
  await page.getByRole("button",{name:"Gaming",exact:true}).click();
  await expect(page.locator("#hero-input")).toHaveValue("Mice");
  await expect(page.getByRole("button",{name:"AI Guide",exact:true})).toBeEnabled();
  const { violations } = await new AxeBuilder({page}).analyze();
  expect(violations.filter(v=>["serious","critical"].includes(v.impact??"")).map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
});

test("S1 S2 category and purpose destinations", async ({page})=>{
  await page.goto("/");
  await page.locator(".home .tile").filter({hasText:"Mice"}).click();
  await expect(page.locator("article")).toHaveCount(2);
  await page.goto("/");
  await page.getByRole("link",{name:"Coding"}).click();
  await expect(page).toHaveURL(/purpose=programming/);
  await expect(page.locator("article")).toHaveCount(1);
  await expect(page.locator("article")).toContainText("Orbit 75");
});
