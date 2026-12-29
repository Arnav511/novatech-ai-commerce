import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("S1 S2 Q3 visual disclosures, starter searches and history",async({page},info)=>{
  await page.goto("/");
  const shop=page.locator(".shop");
  const purpose=page.locator("[aria-controls=purpose-menu]");
  if(info.project.name==="desktop") {
    await shop.hover();
    await expect(shop).toHaveAttribute("aria-expanded","true");
    await purpose.hover();
    await shop.hover();
    await purpose.hover();
    await expect(purpose).toHaveAttribute("aria-expanded","true");
    await page.locator("#purpose-menu .menu-tile").last().hover();
    await expect(page.locator("#purpose-menu .menu-tile:visible")).toHaveCount(5);
    await page.keyboard.press("Escape");
    await expect(purpose).toBeFocused();
  }
  await shop.press("ArrowDown");
  const tiles=page.locator("#shop-menu>.menu-row .menu-tile");
  await expect(tiles.first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(tiles.nth(1)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(shop).toBeFocused();
  const input=page.locator("#hero-input");
  await input.focus();
  await expect(page.getByRole("option")).toHaveCount(3);
  await page.getByRole("option",{name:/Keyboards for coding/}).click();
  await expect(page).toHaveURL(/category=keyboards&purpose=programming/);
  await expect(page.locator("article")).toContainText("Orbit 75");
  await page.getByLabel("Sort products").selectOption("priceDesc");
  await expect(page).toHaveURL(/purpose=programming&sort=priceDesc/);
  await page.goBack();
  await expect(page).toHaveURL(/purpose=programming$/);
  await expect(page.getByLabel("Sort products")).not.toHaveValue("priceDesc");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("C6 G1 S2 Q3 gallery, exact guest favourites, cart handoff and history",async({page})=>{
  await page.goto("/products?category=keyboards");
  await page.getByRole("link",{name:"Inspect Orbit 75"}).click();
  const detail=page.locator("dialog.inspection");
  await detail.getByRole("button",{name:"Expand gallery"}).click();
  const gallery=page.locator(".gallery-overlay");
  await expect(gallery.locator(".next")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(gallery).toContainText("Illustrative setup");
  await page.keyboard.press("Escape");
  for(const name of ["Black","Blue","Black"]) await detail.getByRole("radio",{name}).check();
  await detail.getByRole("button",{name:"Save KB-BLACK"}).click();
  await page.keyboard.press("Escape");
  await page.goto("/");
  const recent=page.locator(".recent li");
  await expect(recent).toHaveCount(2);
  await expect(recent.first()).toContainText("KB-BLACK");
  await page.getByRole("button",{name:"Remove KB-BLUE from history"}).click();
  await expect(recent).toHaveCount(1);
  await page.getByRole("button",{name:"Clear history"}).click();
  await expect(page.locator(".recent")).toHaveCount(0);
  await page.getByRole("button",{name:"Wishlist, 1 saved"}).click();
  const saved=page.locator("dialog.wishlist");
  await expect(saved).toContainText("KB-BLACK");
  const {violations}=await new AxeBuilder({page}).include("dialog.wishlist").analyze();
  expect(violations.filter(v=>["critical","serious"].includes(v.impact??"")).map(v=>v.id)).toEqual([]);
  await saved.getByRole("button",{name:"Add KB-BLACK to cart"}).click();
  await expect(saved).toContainText("Added 1 × KB-BLACK");
  await saved.getByRole("button",{name:/Remove KB-BLACK/}).click();
  await expect(saved).toContainText("Your wishlist is empty");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".saved-button")).toHaveAccessibleName("Wishlist, 0 saved");
  await page.locator(".cart-button").click();
  await expect(page.locator(".cart-option")).toContainText("KB-BLACK");
  await page.getByRole("link",{name:"View full cart"}).click();
  await expect(page.locator(".full-cart .subtotal")).toContainText("₹4,299.00");
  await page.getByRole("link",{name:"Continue shopping"}).click();
  await expect(page).toHaveURL(/\/products$/);
});

test("C6 Q5 unavailable saved references never fall through to a different SKU",async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("novatech.saved.v1",JSON.stringify([
    null,{id:"bad",sku:"bad"},{id:"00000000-0000-4000-8000-000000000000",sku:"GONE"}
  ])));
  await page.goto("/");
  await page.getByRole("button",{name:"Wishlist, 1 saved"}).click();
  const saved=page.locator(".wishlist");
  await expect(saved).toContainText("Option unavailable");
  await expect(saved.locator(".cart-action")).toHaveCount(0);
  await saved.getByRole("button",{name:/Remove GONE/}).click();
  await expect(saved).toContainText("Your wishlist is empty");
});
