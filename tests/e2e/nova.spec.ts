import {test,expect} from "@playwright/test";
import {randomUUID} from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import type {GuideResult as Reply} from "@/domain/assistant";
import type {Detail} from "@/features/catalog/choices";

const until=()=>new Date(Date.now()+60000).toISOString();

test("M7.6 S3 P08 catalog starters reach real listings independently of Nova",async({page})=>{
  const requests:string[]=[];
  page.on("request",r=>{if(r.url().includes("/api/assistant/")) requests.push(r.method());});
  for(const [label,category,purpose] of [
    ["Gaming mice under ₹2,500","mice","gaming"],["Headphones for studying","headphones","study"],
    ["Keyboards for coding","keyboards","programming"],
  ]){
    await page.goto("/");
    await page.locator("#hero-input").focus();
    await page.getByRole("option",{name:label}).click();
    await expect(page).toHaveURL(new RegExp("category="+category+"&purpose="+purpose));
    if(category==="mice") expect(new URL(page.url()).searchParams.get("maxPrice")).toBe("2500");
    await expect(page.locator(".product-grid article").first()).toBeVisible();
  }
  expect(requests).toEqual([]);
});

test("M7.6 Q3 P08 tour progress, disabled access, draft continuity and independent settings",async({page})=>{
  await page.goto("/");
  await page.locator(".meet").click();
  const tour=page.getByRole("dialog",{name:"Take a tour"});
  await tour.getByText("Next").press("Enter");
  await tour.getByLabel("Minimize tour").click();
  await page.getByLabel("Resume tour").click();
  await expect(tour).toContainText("2 / 5");
  await tour.getByText("Previous").click();
  await expect(tour).toContainText("1 / 5");
  await tour.getByText("Skip").click();
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  await page.route("**/api/assistant/session",r=>r.fulfill({json:{enabled:false,state:"temporarily-unavailable"}}),{times:1});
  await page.locator(".finder").click();
  await expect(panel).toContainText("temporarily unavailable");
  await expect(panel.getByRole("textbox")).toHaveCount(0);
  await panel.getByRole("button",{name:"Continue shopping",exact:true}).click();
  await expect(page.locator(".finder")).toBeFocused();
  await page.route("**/api/assistant/session",r=>r.fulfill({json:{enabled:true,mode:"simulation",expiresAt:until()}}));
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.locator(".inline-entry .ai").click();
  const field=panel.getByLabel("Message Guide");
  await field.fill("My unsent draft");
  await panel.getByLabel("Expand Guide").click();
  await panel.getByLabel("Hide Nova").click();
  await expect(panel.locator(".nova-figure")).toHaveCount(0);
  await panel.getByLabel("Minimize Guide").click();
  await page.getByLabel("Restore Guide").click();
  await expect(field).toHaveValue("My unsent draft");
  await panel.getByLabel("Show Nova").click();
  await expect(panel.locator(".nova-figure")).toBeVisible();
  await expect(panel.locator(".nova-figure")).toHaveCSS("animation-name","none");
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
});

// Browser-only response fixtures mirror 93a63ec. Never dispatch a real action.
test("M7.6 A1–A4 Q3 advice belongs to one SKU and education supersedes a review",async({page})=>{
  const rows:{id:string;sku:string}[]=await (await page.request.get("/api/catalog?family=mice")).json();
  const products=await Promise.all(rows.slice(0,2).map(async row=>{
    const p:Detail=await (await page.request.get("/api/catalog?id="+row.id)).json();
    const v=p.variants.find(item=>item.sku===row.sku)!;
    return {id:p.id,name:p.name,category:p.category,categoryName:p.categoryName,sku:v.sku,option:JSON.stringify([["color",v.label]]),
      variantId:v.id,price:v.seenPrice,stock:v.stock,revision:v.seenVariantRevision,model:p.model,colour:v.label,
      factIds:[],facts:[],image:null,alt:null,unmet:[]};
  }));
  const p=products[1];
  const session={enabled:true,mode:"simulation",expiresAt:until(),priorTurnId:null as string|null};
  const requests:string[]=[];
  await page.route("**/api/assistant/session",r=>r.fulfill({json:session}));
  await page.route("**/api/assistant/actions/*",route=>{requests.push("unexpected decision");return route.abort();});
  await page.route("**/api/assistant/turns",route=>{
    const {message,cartRevision}=route.request().postDataJSON();
    requests.push(message);
    const answer:Reply={kind:"matches",products:[],turnId:randomUUID(),expiresAt:until(),simulated:true,text:"In stock."};
    const advice={sku:p.sku,reason:"Listed for gaming.",tradeoff:"Check the connection before choosing."};
    if(message==="mice") Object.assign(answer,{products,advice});
    if(message==="I choose option 2") Object.assign(answer,{products:[p],resultPosition:2,
      summary:{filters:"Mice",results:products.map((v,i)=>({name:v.name,selected:i===1}))}});
    if(message==="review") {
      answer.kind="proposal";
      answer.text="Please check the item and quantity before confirming.";
      answer.proposal={id:randomUUID(),proof:"a".repeat(43),expected:cartRevision,expiresAt:until(),quantity:1,
        name:p.name,option:p.colour,sku:p.sku,stock:p.stock,unitPrice:p.price,resultingQuantity:1,lineTotal:p.price};
    }
    if(message==="OLED") answer.text="General guidance · OLED pixels emit their own light.";
    if(message==="another") Object.assign(answer,{products:[products[0]],advice});
    if(message==="quantity") {
      answer.kind="clarify";
      answer.text="How many?";
      answer.missingQuantity={name:p.name,option:p.colour,sku:p.sku};
    }
    session.priorTurnId=answer.turnId;
    return route.fulfill({json:answer});
  });
  await page.goto("/");
  await page.locator(".inline-entry .ai").click();
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  const field=panel.getByLabel("Message Guide");
  async function ask(q:string) {
    await field.fill(q);
    await field.press("Enter");
    await expect(panel.locator(".nova-exchange").last().locator(".guide-mine")).toContainText(q);
    await expect(field).toBeEditable();
  }
  await ask("mice");
  const cards=panel.getByRole("article");
  await expect(cards.nth(0)).toContainText(products[0].sku);
  await expect(cards.nth(0)).not.toContainText("Why this pick");
  await expect(cards.nth(1).locator(".nova-variant")).toHaveText(p.colour+" · "+p.sku);
  await expect(cards.nth(1)).toContainText("Trade-off");
  await cards.nth(1).getByText("Select",{exact:true}).click();
  await expect(field).toHaveValue("I choose option 2");
  expect(requests).toEqual(["mice"]);
  await field.press("Enter");
  await expect(cards.last()).toContainText("Selected");
  await expect(cards.last()).not.toContainText("Why this pick");
  await expect(panel.locator(".result-number").last()).toHaveText("Result 2");
  await ask("quantity");
  await expect(panel.locator(".nova-quantity")).toContainText(p.sku);
  await ask("review");
  const confirm=panel.getByRole("button",{name:"Confirm addition"});
  await expect(confirm).toBeEnabled();
  await ask("OLED");
  await expect(panel.locator(".nova-answer").last()).toContainText("General guidance");
  await expect(confirm).toHaveCount(0);
  await panel.getByLabel("Minimize Guide").click();
  await page.getByLabel("Restore Guide").click();
  await expect(panel.locator(".nova-answer").last()).toContainText("General guidance");
  await expect(confirm).toHaveCount(0);
  await ask("another");
  await expect(cards.last()).not.toContainText("Why this pick");
  expect(requests).toEqual(["mice","I choose option 2","quantity","review","OLED","another"]);
  const scan=await new AxeBuilder({page}).include(".guide").analyze();
  expect(scan.violations.filter(v=>["critical","serious"].includes(v.impact??"")).map(v=>v.id)).toEqual([]);
});

test("Q1 Q2 A4 explicit consent, changed terms and expired access discard obsolete controls",async({page})=>{
  let redemptions=0,decisions=0;
  const access={enabled:true,mode:"mock"};
  await page.route("**/api/assistant/session",route=>{
    if(route.request().method()==="GET") return route.fulfill({json:access});
    expect(route.request().postDataJSON().consent).toBe(true);
    redemptions++;
    return route.fulfill({json:{...access,expiresAt:until(),priorTurnId:null}});
  });
  await page.route("**/api/assistant/turns",route=>{
    const {cartRevision}=route.request().postDataJSON();
    const answer:Reply={kind:"proposal",text:"Please check the item and quantity before confirming.",products:[],
      turnId:randomUUID(),expiresAt:until(),simulated:true,proposal:{id:randomUUID(),expected:cartRevision,
        proof:"a".repeat(43),expiresAt:until(),sku:"MS-SWIFT",name:"Swift 60",option:"black",
        quantity:1,stock:5,unitPrice:"2299.00",lineTotal:"2299.00",resultingQuantity:1}};
    return route.fulfill({json:answer});
  });
  await page.route("**/api/assistant/actions/*",route=>{
    decisions++;
    return decisions===1?route.fulfill({status:409,json:{message:"Price, availability or cart contents changed. Review the item again."}}):
      route.fulfill({status:401,json:{message:"A valid invitation and the original browser are required."}});
  });
  await page.goto("/");
  await page.locator(".inline-entry .ai").click();
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  const redeem=panel.getByLabel("Redeem invitation");
  await panel.getByLabel("Invitation code").fill("test-only");
  await expect(redeem).toBeDisabled();
  expect(redemptions).toBe(0);
  await panel.getByRole("checkbox",{name:/external processing by OpenAI/}).check();
  await redeem.click();
  const field=panel.getByLabel("Message Guide");
  const confirm=panel.getByRole("button",{name:"Confirm addition"});
  for(const message of ["contents changed","original browser"]){
    await field.fill("Review one MS-SWIFT");
    await field.press("Enter");
    await confirm.click();
    await expect(panel.getByRole("status")).toContainText(message);
    await expect(confirm).toHaveCount(0);
  }
  await expect(panel).toContainText("Session expired");
  await expect(redeem).toBeDisabled();
  expect(redemptions).toBe(1);
  expect(decisions).toBe(2);
});
