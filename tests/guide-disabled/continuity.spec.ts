import {test,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("P4 S1–S5 G1–G3 Q3 Q5 a closed Guide leaves discovery and cart edits usable",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("heading",{name:"Featured Products"})).toBeVisible();
  const guide=page.getByRole("button",{name:"AI Guide",exact:true});
  const pending=crypto.randomUUID();
  await page.evaluate(key=>sessionStorage.setItem("nova.guide.pending",key),pending);
  await guide.press("Enter");
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  await expect(panel.getByRole("heading",{name:/Guide is .*disabled/})).toBeVisible();
  await expect(panel.getByLabel("Invitation code")).toHaveCount(0);
  await expect(panel.getByText(/Explore and your cart/)).toBeVisible();
  const {violations}=await new AxeBuilder({page}).analyze();
  expect(violations.filter(v=>["serious","critical"].includes(v.impact??""))).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(guide).toBeFocused();
  // A production denial uses the same UI without injecting any authority into the server.
  await page.route("**/api/assistant/session",route=>route.fulfill({
    json:{enabled:false,state:"temporarily-unavailable"},
  }),{times:1});
  await guide.click();
  await expect(panel.getByRole("heading",{name:/temporarily unavailable/})).toBeVisible();
  await expect(panel.getByRole("button",{name:"Redeem invitation"})).toHaveCount(0);
  expect(await page.evaluate(()=>sessionStorage.getItem("nova.guide.pending"))).toBe(pending);
  await page.keyboard.press("Escape");
  await page.goto("/products?category=keyboards&q=Orbit");
  await page.getByRole("link",{name:"Inspect Orbit 75"}).click();
  const product=page.getByRole("dialog",{name:"Product inspection"});
  await product.getByRole("radio",{name:"Black"}).check();
  await product.getByRole("radio",{name:"Blue"}).check();
  await product.getByRole("button",{name:"Add to cart"}).click();
  await expect(product.getByRole("status")).toContainText("Added 1 × KB-BLUE");
  await page.keyboard.press("Escape");
  await page.reload();
  await page.getByRole("button",{name:/Open cart, 1 item/}).click();
  const drawer=page.getByRole("dialog",{name:"Shopping cart"});
  await drawer.getByRole("button",{name:"Increase KB-BLUE"}).click();
  await expect(drawer.locator(".subtotal")).toContainText("₹6,599.00");
});
