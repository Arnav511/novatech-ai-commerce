import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const drawer=(page:Page)=>page.getByRole("dialog",{name:"Shopping cart"});
const open=(page:Page)=>page.getByRole("button",{name:/Open cart/});
const inspect=(page:Page)=>page.getByRole("dialog",{name:"Product inspection"});
async function accessible(page:Page) {
  const {violations}=await new AxeBuilder({page}).analyze();
  expect(violations.filter(v=>["serious","critical"].includes(v.impact??"")).map(v=>[v.id,v.nodes.map(n=>n.target)])).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
async function ready(page:Page) {
  await expect(drawer(page).getByText(/Updating cart|Loading cart/)).toHaveCount(0);
}

test("S1 S2 G1–G3 Q3 keyboard browse, exact variants, edits and persistence",async({page,browser},info)=>{
  test.setTimeout(70000);
  const capture=async(name:string)=>page.screenshot({path:`review/m4/${info.project.name}-${name}.png`,animations:"disabled"});
  await page.goto("/products?category=keyboards");
  await open(page).focus();
  await page.keyboard.press("Enter");
  const cart=drawer(page);
  await expect(cart.getByText("Your cart is empty")).toBeVisible();
  await expect(cart.getByRole("button",{name:"Close cart"})).toBeFocused();
  await capture("empty");
  await accessible(page);
  await page.keyboard.press("Escape");
  await expect(open(page)).toBeFocused();
  await page.getByRole("link",{name:"Inspect Orbit 75"}).click();
  const detail=inspect(page);
  await expect(detail.getByRole("radio",{name:"Blue"})).toBeChecked();
  await capture("inspection");
  await detail.getByRole("radio",{name:"Red"}).check();
  await expect(detail.getByRole("button",{name:"Sold out"})).toBeDisabled();
  await capture("unavailable");
  await detail.getByRole("radio",{name:"Blue"}).check();
  await detail.getByRole("spinbutton").fill("2");
  await detail.getByRole("button",{name:"Add to cart"}).click();
  await expect(detail.getByRole("status")).toContainText("Added 2 × KB-BLUE");
  await expect(cart).toHaveCount(0);
  await detail.getByRole("button",{name:"Add to cart"}).click();
  await expect(detail.getByRole("alert")).toContainText("Only 2 available");
  await capture("error");
  await detail.getByRole("radio",{name:"Black"}).check();
  await detail.getByRole("button",{name:"Add to cart"}).click();
  await expect(detail.getByRole("status")).toContainText("Added 1 × KB-BLACK");
  await page.keyboard.press("Escape");
  await expect(detail).toHaveCount(0);
  await expect(open(page)).toHaveAccessibleName("Open cart, 3 items");
  await expect(page.locator(".cart-toast")).toContainText("Added 1 × KB-BLACK");
  await capture("notification");
  await page.reload();
  await expect(open(page)).toHaveAccessibleName("Open cart, 3 items");
  const state=await page.context().storageState();
  const cookie=state.cookies.find(c=>c.name==="__Host-nova-guest");
  expect(cookie?.httpOnly && cookie.secure && cookie.sameSite==="Lax" && cookie.path==="/").toBe(true);
  expect(cookie!.expires-Date.now()/1000).toBeGreaterThan(29*86400);
  expect(await page.evaluate(()=>document.cookie.includes("nova-guest"))).toBe(false);
  const restored=await browser.newContext({storageState:{cookies:state.cookies,origins:[]}});
  try {
    const fresh=await restored.newPage();
    await fresh.goto(page.url());
    await expect(open(fresh)).toHaveAccessibleName("Open cart, 3 items");
  } finally {await restored.close();}
  await open(page).click();
  await expect(cart.locator(".subtotal")).toContainText("₹10,898.00");
  await ready(page);
  await expect(cart.getByRole("listitem")).toHaveCount(2);
  await capture("variants");
  await accessible(page);
  await cart.getByRole("button",{name:"Decrease KB-BLUE"}).click();
  await expect(cart.locator(".subtotal")).toContainText("₹7,598.50");
  await capture("quantity");
  await cart.getByRole("button",{name:"Increase KB-BLUE"}).click();
  await expect(cart.locator(".subtotal")).toContainText("₹10,898.00");
  await cart.getByRole("button",{name:"Remove KB-BLACK"}).click();
  await expect(cart.locator(".subtotal")).toContainText("₹6,599.00");
  await capture("populated");
  await cart.getByRole("link",{name:"Orbit 75"}).click();
  await expect(cart).toHaveCount(0);
  await expect(detail.getByRole("radio",{name:"Blue"})).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/products\?category=keyboards$/);
  await open(page).click();
  await cart.getByRole("button",{name:"Clear cart"}).click();
  await cart.getByRole("button",{name:"Cancel"}).click();
  await expect(cart.getByRole("listitem")).toHaveCount(1);
  await cart.getByRole("button",{name:"Clear cart"}).click();
  await cart.getByRole("button",{name:"Confirm clear"}).click();
  await expect(cart.getByText("Your cart is empty")).toBeVisible();
  await cart.getByRole("button",{name:"Continue shopping"}).click();
  await page.reload();
  await open(page).click();
  await expect(cart.getByText("Your cart is empty")).toBeVisible();
});

test("G1 G3 Q5 quick addition reconciles a lost response exactly once",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("/");
  let writes=0;
  let lookups=0;
  page.on("request",request=>{if(request.url().includes("/api/cart/operations/")) lookups++;});
  await page.route("**/api/cart/items",async route=>{
    writes++;
    const result=await route.fetch();
    expect(result.status()).toBe(200);
    await route.abort("failed");
  });
  await page.getByRole("button",{name:"Add MS-DESK to cart"}).click();
  await expect(open(page)).toHaveAccessibleName("Open cart, 1 item");
  expect(writes).toBe(1);
  expect(lookups).toBe(1);
  await open(page).click();
  await expect(drawer(page).locator(".subtotal")).toContainText("₹1,299.50");
  await expect(drawer(page)).toHaveCSS("animation-name","none");
  await expect(drawer(page).getByRole("listitem")).toHaveCount(1);
});

test("Q1 G2 private responses, strict origin, forgery, replay, isolation and size limits",async({request,playwright,baseURL})=>{
  const origin=baseURL!;
  const headers={"Origin":origin,"Content-Type":"application/json","X-Cart-Bootstrap":"1"};
  const before=await request.get("/api/cart");
  expect(before.status()).toBe(401);
  expect(before.headers()["cache-control"]).toContain("no-store");
  expect((await request.post("/api/guest",{headers:{...headers,Origin:"https://foreign.invalid"}})).status()).toBe(403);
  const start=await request.post("/api/guest",{headers,data:{}});
  expect(start.status()).toBe(200);
  const {csrf}=await start.json();
  const key=randomUUID();
  const write={...headers,"X-Cart-CSRF":csrf,"Idempotency-Key":key,"If-Match":'"0"'};
  const data={sku:"MS-DESK",quantity:1,seenPrice:"1299.50",seenVariantRevision:"1"};
  const post=(custom:Record<string,string>,body:unknown=data)=>request.post("/api/cart/items",{headers:custom,data:body as object});
  expect((await post({...write,Origin:"https://other.invalid"})).status()).toBe(403);
  expect((await post(headers)).status()).toBe(403);
  expect((await post({...write,"X-Cart-CSRF":"x".repeat(43)})).status()).toBe(403);
  expect((await post({...write,"If-Match":""})).status()).toBe(428);
  expect((await post(write,{...data,price:1})).status()).toBe(422);
  expect((await post(write,{...data,seenPrice:"0.01"})).status()).toBe(409);
  expect((await post(write,{...data,quantity:0})).status()).toBe(422);
  expect((await post(write,{...data,guestId:randomUUID()})).status()).toBe(422);
  expect((await post(write,{...data,sku:"x".repeat(17000)})).status()).toBe(413);
  expect((await request.get("/api/cart?guest=other")).status()).toBe(400);
  expect((await (await request.get("/api/cart")).json()).count).toBe(0);
  const accepted=await post(write);
  expect(accepted.status()).toBe(200);
  expect(accepted.headers()["cache-control"]).toContain("private");
  expect((await (await post(write)).json()).replayed).toBe(true);
  expect((await post(write,{...data,quantity:2})).status()).toBe(409);
  const other=await playwright.request.newContext({baseURL});
  try {
    await other.post("/api/guest",{headers,data:{}});
    expect((await (await other.get("/api/cart")).json()).count).toBe(0);
    expect((await other.get("/api/cart/operations/"+key)).status()).toBe(404);
    expect((await other.post("/api/cart/items",{headers:write,data})).status()).toBe(403);
    expect((await other.get("/api/cart",{headers:{Cookie:"__Host-nova-guest="+"x".repeat(43)}})).status()).toBe(401);
  } finally {await other.dispose();}
});

test("G2 Q3 Q5 narrow drawer and retry reuse the original request after a missing receipt",async({page})=>{
  await page.setViewportSize({width:320,height:720});
  const keys:string[]=[];
  await page.route("**/api/cart/items",async route=>{
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length===1) await route.abort("failed");
    else await route.continue();
  });
  await page.goto("/products?category=headphones");
  await page.getByRole("button",{name:"Add HP-TALK to cart"}).click();
  await expect(open(page)).toHaveAccessibleName("Open cart, 1 item");
  expect(keys.length===2 && keys[0]===keys[1]).toBe(true);
  await open(page).click();
  await expect(drawer(page).locator(".subtotal")).toContainText("₹1,599.00");
  await ready(page);
  expect(await drawer(page).evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(open(page)).toBeFocused();
  await page.context().clearCookies();
  await page.getByRole("button",{name:"Add HP-TALK to cart"}).click();
  await expect(page.locator(".cart-toast")).toContainText("Enable cookies");
  await open(page).click();
  await expect(drawer(page).getByText("Your cart is empty")).toBeVisible();
});

test("G2 persisted guest survives a browser process restart",async({playwright,baseURL},info)=>{
  test.setTimeout(60000);
  const profile=await mkdtemp(join(tmpdir(),"novatech-cart-"));
  const launch=()=>playwright.chromium.launchPersistentContext(profile,{
    channel:info.project.use.channel,baseURL,viewport:info.project.use.viewport,isMobile:info.project.use.isMobile,
  });
  try {
    const first=await launch();
    try {
      const page=await first.newPage();
      await page.goto("/products");
      await page.getByRole("button",{name:"Add KB-FULL to cart"}).click();
      await expect(open(page)).toHaveAccessibleName("Open cart, 1 item");
    } finally {await first.close();}
    const second=await launch();
    try {
      const page=await second.newPage();
      await page.goto("/");
      await expect(open(page)).toHaveAccessibleName("Open cart, 1 item");
      await open(page).click();
      await expect(drawer(page).locator(".subtotal")).toContainText("₹1,199.00");
    } finally {await second.close();}
  } finally {await rm(profile,{recursive:true,force:true,maxRetries:3});}
});
