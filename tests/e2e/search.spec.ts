import {expect,test} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("M7.2 S1 S3 Q3 grouped completions, keyboard selection and scoped search",async({page})=>{
  await page.goto("/");
  const field=page.locator("#hero-input");
  const list=page.getByRole("listbox");
  const origin=await page.locator(".tiles").boundingBox();
  await field.fill("KeY");
  await expect(field).toHaveAttribute("autocomplete","off");
  await expect(field).toHaveAttribute("aria-expanded","true");
  await expect(list.getByRole("group",{name:"Suggestions"}).getByRole("option")).toHaveCount(2);
  await expect(list.locator('[data-kind=category] mark')).toHaveText("Key");
  await expect(list.locator('[data-kind=product]')).toHaveCount(2);
  await expect(list).toContainText("₹3,299.50");
  await expect(list).toContainText("In stock");
  await expect(list.locator("img").first()).toBeAttached();
  expect((await page.locator(".tiles").boundingBox())!.y).toBeCloseTo(origin!.y,0);
  await field.press("ArrowUp");
  await expect(list.locator('[aria-selected=true]')).toHaveText("Ask Nova");
  await field.press("Escape");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("KeY");
  await expect(field).not.toHaveAttribute("aria-activedescendant");
  await field.click();
  await expect(list).toHaveCount(1);
  await page.locator("h1").click();
  await expect(list).toHaveCount(0);
  await field.click();
  for(let i=0;i<3;i++) await field.press("ArrowDown");
  const selected=list.locator('[aria-selected=true]');
  await expect(selected).toHaveAttribute("data-kind","category");
  await expect(field).toHaveAttribute("aria-activedescendant",(await selected.getAttribute("id"))!);
  const audit=await new AxeBuilder({page}).include(".inline-entry").analyze();
  expect(audit.violations.filter(v=>["serious","critical"].includes(v.impact??"")).map(v=>v.id)).toEqual([]);
  await field.press("Enter");
  await expect(page).toHaveURL(/products\?category=keyboards$/);
  const dock=page.locator("#dock-input");
  await dock.fill(" Orbit ");
  await expect(list.getByRole("option",{name:/Orbit 75/})).toBeVisible();
  await dock.press("Enter");
  await expect(page).toHaveURL(/category=keyboards&q=Orbit/);
  await expect(list).toHaveCount(0);
});

test("M7.2 S2 S3 Q5 interrupted lookups, clearing, error and exact SKU inspection",async({page})=>{
  await page.goto("/");
  const field=page.locator("#hero-input");
  const list=page.getByRole("listbox");
  let release!:()=>void;
  const held=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/catalog?q=led",async route=>{await held;await route.continue();});
  const pending=page.waitForRequest("**/api/catalog?q=led");
  await field.fill("led");
  await pending;
  try {
    await field.fill("orb");
    await page.getByRole("button",{name:"Clear search"}).click();
    await expect(list).toHaveCount(0);
    await expect(field).toBeFocused();
    await field.fill("no-such-gear");
    await expect(list).toContainText("No matching products");
  } finally {release();}
  await page.route("**/api/catalog?q=offline",route=>route.abort());
  await field.fill("offline");
  await expect(list).toContainText("unavailable");
  await field.fill("rBI");
  const option=list.getByRole("option",{name:/Orbit 75/});
  await expect(option).toContainText("KB-BLUE");
  await expect(option.locator("mark")).toHaveText("rbi");
  await expect(list).not.toContainText("Ledger");
  await option.click();
  await expect(page).toHaveURL(/\/products\/[\da-f-]+\?sku=KB-BLUE$/);
  await expect(page.getByRole("radio",{name:"blue"})).toBeChecked();
});

test("M7.2 S03 Q3 A3 touch, reduced effects and explicit Guide draft",async({browser,baseURL})=>{
  const page=await browser.newPage({baseURL,hasTouch:true,isMobile:true,viewport:{width:390,height:844},reducedMotion:"reduce"});
  try {
    const requests:string[]=[];
    page.on("request",r=>{if(r.url().includes("/api/assistant/")) requests.push(r.url());});
    // Only simulate the invitation status. No message is submitted.
    await page.route("**/api/assistant/session",route=>route.fulfill({json:{
      enabled:true,mode:"simulation",expiresAt:new Date(Date.now()+60000).toISOString(),
    }}));
    await page.goto("/");
    await page.getByText("Display",{exact:true}).click();
    await page.getByRole("switch",{name:"Reduce glow"}).click();
    await page.locator(".shop").tap();
    await page.getByRole("button",{name:"Search products"}).tap();
    const field=page.locator("#search-input");
    await field.fill("Orbit");
    const list=page.getByRole("listbox");
    await expect(list).toHaveCount(1);
    await expect(list).toContainText("Orbit 75");
    await expect(list).toHaveCSS("box-shadow","none");
    expect(await list.evaluate(n=>n.getAnimations({subtree:true}).length)).toBe(0);
    expect(requests).toEqual([]);
    await list.getByRole("option",{name:"Ask Nova"}).tap();
    await expect(page.getByLabel("Message Guide")).toHaveValue("Orbit");
    expect(requests.map(url=>new URL(url).pathname)).toEqual(["/api/assistant/session"]);
  } finally {await page.close();}
});
test("S3 Q5 a reopened prefix waits for fresh terms and singular categories reach the catalog",async({page})=>{
  await page.goto("/");
  const input=page.locator("#hero-input");
  const products=page.locator('[role=listbox][aria-hidden=false] [data-kind=product]');
  await input.fill("orb");
  await expect(products).toContainText("KB-BLUE");
  await input.press("Escape");
  let release!:()=>void;
  const held=new Promise<void>(resolve=>{release=resolve;});
  await page.route("**/api/catalog?q=orb",async route=>{await held;await route.continue();});
  const requested=page.waitForRequest("**/api/catalog?q=orb");
  await input.click();
  await requested;
  try {
    await expect(products).toHaveCount(0);
    await expect(page.locator(".match-skeleton").first()).toBeVisible();
    await input.fill("keyboard");
    await expect(products).toHaveCount(2);
  } finally {release();}
  await input.press("Enter");
  await expect(page).toHaveURL(/products\?category=keyboards$/);
  await expect(page.locator(".product-card")).toHaveCount(2);
});

test("S4 Q3 price handles, precise values and collapsible groups share a single filter form",async({page,isMobile})=>{
  await page.goto("/products?category=keyboards");
  // S4. The listing can still be streaming when navigation completes. Never
  // skip the mobile trigger because of a one-time visibility snapshot.
  if(isMobile) {
    await page.getByRole("button",{name:"Filters",exact:true}).click();
    await expect(page.getByRole("dialog",{name:"Product filters"})).toBeVisible();
  }
  const form=page.locator(".filter-form:visible");
  await form.getByLabel("Maximum",{exact:true}).fill("3300");
  await form.getByRole("slider",{name:"Upper price handle"}).press("ArrowLeft");
  await expect(form.getByLabel("Maximum",{exact:true})).toHaveValue("3299");
  await form.getByLabel("Maximum",{exact:true}).fill("3299.50");
  await form.getByLabel("blue",{exact:true}).check();
  await form.locator("summary").filter({hasText:"Colour"}).click();
  await form.getByRole("button",{name:"Apply filters"}).click();
  await expect(page).toHaveURL(/maxPrice=3299.50/);
  await expect(page.locator(".product-card")).toHaveCount(1);
  await expect(page.locator(".product-card")).toContainText("Orbit 75");
});
