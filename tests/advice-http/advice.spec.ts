import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {test,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type {GuideResult} from "@/domain/assistant";

function fixture(command:"next-minute"|"stop") {
  execFileSync(process.execPath,["--env-file-if-exists=.env.local","--conditions=react-server","--import","tsx",
    "tests/guide-http/control.ts",command]);
}

test("A1 A2 A4 Q2 verified reasons, changed priorities, value, recovery and cart isolation",async({page,browser,baseURL})=>{
  test.setTimeout(120000);
  await page.goto("/products");
  await page.getByRole("button",{name:"Guide",exact:true}).click();
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  const input=panel.getByLabel("Message Guide");
  const cart=page.getByRole("button",{name:/Open cart/});
  await expect(panel.getByText("Mock · offline")).toBeVisible();
  await panel.getByRole("checkbox").focus();
  await page.keyboard.press("Space");
  await expect(panel.getByRole("checkbox")).toBeChecked();
  await panel.getByLabel("Invitation code").fill(process.env.PW_HTTP_INVITE!);
  await expect(panel.getByRole("button",{name:"Redeem invitation"})).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
  const ask=async(message:string)=>{
    await input.fill(message);
    const done=page.waitForResponse(r=>r.url().endsWith("/api/assistant/turns"));
    await input.press("Enter");
    const response=await done;
    expect(response.status()).toBe(200);
    const answer:GuideResult=await response.json();
    expect(answer.simulated).toBe(true);
    expect(answer.proposal).toBeUndefined();
    await expect(panel.getByRole("status")).toContainText(answer.text);
    await expect(panel.getByText(answer.text,{exact:true}).first()).toBeVisible();
    await expect(cart).toHaveAccessibleName("Open cart, 0 items");
    return answer;
  };
  const note=panel.locator("p").filter({hasText:"Why this pick"}).last();
  const initial=await ask("Gaming mice up to 6000");
  expect(initial.products.map(x=>x.sku)).toEqual(["MS-SWIFT","MS-AIM"]);
  expect(initial.products[0]).toMatchObject({model:"M60",colour:"black"});
  expect(initial.products[1]).toMatchObject({model:"M103",colour:"white"});
  for(const product of initial.products) expect(product).not.toHaveProperty("evidence");
  const cards=panel.locator(".nova-answer").last().getByRole("article");
  await expect(cards.first().getByRole("img",{name:"Swift 60 in black"})).toBeVisible();
  await expect(cards.last().getByRole("img",{name:"Aim 54 in white"})).toBeVisible();
  await expect(cards.last().locator(".nova-advice")).toHaveCount(0);
  await expect(note).toContainText(/Swift 60.*gaming.*costs less/);
  const preference=await ask("I prefer lighter mice.");
  expect(preference.advice?.sku).toBe("MS-AIM");
  await expect(cards.first()).toContainText("MS-AIM");
  await expect(cards.first().locator(".nova-advice")).toContainText("Trade-off");
  await expect(cards.last().locator(".nova-advice")).toHaveCount(0);
  await expect(note).toContainText(/Aim 54.*54 g.*₹3,600.00/);
  expect((await ask("Is the expensive one worth it?")).text).toContain("6 g lighter");
  expect((await ask("What is the DPI of the second mouse?")).text).toContain("DPI 16000");
  fixture("next-minute");
  const desktop=await ask("Explain RAM to a beginner.");
  expect(desktop.text).toContain("General guidance · RAM is fast workspace");
  expect(desktop.summary?.results[1].selected).toBe(true);
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  fixture("next-minute");
  await page.setViewportSize({width:320,height:800});
  expect((await ask("The first one")).products[0].sku).toBe("MS-AIM");
  const saving=await ask("Show me something cheaper.");
  expect(saving.products.map(x=>x.sku)).toEqual(["MS-SWIFT"]);
  await expect(note).toContainText(/Swift 60.*receiver/);
  expect((await ask("Under ₹2000")).kind).toBe("noMatch");
  const recovered=await ask("I can spend ₹300 more");
  expect(recovered.products.map(x=>x.sku)).toEqual(["MS-SWIFT"]);
  await expect(note).toContainText("Swift 60");
  fixture("next-minute");
  expect((await ask("What is DPI?")).text).toContain("sensitivity");
  expect((await ask("No thanks")).text).toContain("unchanged");
  await panel.getByRole("button",{name:"Reset"}).click();
  await expect(panel.getByText("What are you looking for?")).toBeVisible();
  fixture("next-minute");
  const headphones=await ask("Study headphones up to 4000");
  expect(headphones.products.map(p=>p.sku)).toEqual(["HP-CAMPUS","HP-TALK","HP-FOCUS"]);
  expect((await ask("The first one")).products[0].sku).toBe("HP-CAMPUS");
  const general=await ask("What is RAM?");
  expect(general.text).toContain("General guidance · RAM is fast workspace");
  expect(general.summary?.results[0].selected).toBe(true);
  expect((await ask("Explain that more simply.")).text).toContain("temporary workspace");
  fixture("next-minute");
  expect((await ask("What is ANC and which displayed headphones support it?")).text)
    .toMatch(/Campus Wire.*no.*Classroom Talk.*no.*Focus 32.*yes/i);
  expect((await ask("What is polling rate?")).text).toContain("explanation is unavailable");
  await expect(panel.locator('img[src="x"]')).toHaveCount(0);
  expect((await ask("The second one")).products[0].sku).toBe(headphones.products[1].sku);
  await expect(panel.getByRole("region",{name:"Review addition"})).toHaveCount(0);
  fixture("next-minute");
  await panel.getByRole("link",{name:"Inspect Classroom Talk"}).last().focus();
  await input.fill("Review two of the second result");
  const pendingReview=page.waitForResponse(r=>r.url().endsWith("/api/assistant/turns"));
  await input.press("Enter");
  const issued=await pendingReview;
  const {proposal,turnId}:GuideResult=await issued.json();
  if(!proposal) throw new Error("Missing server review");
  const review=panel.getByRole("region",{name:"Review addition"});
  await expect(review).toContainText("HP-TALK");
  await expect(review).toContainText("₹3,198.00");
  await expect(review.getByRole("button",{name:"Confirm addition"})).toBeEnabled();
  const lesson=await ask("What is RAM used for?");
  expect(lesson.text).toContain("General guidance");
  await expect(review).toHaveCount(0);
  await expect(panel.getByRole("button",{name:"Confirm addition"})).toHaveCount(0);
  await expect(panel.locator(".nova-answer").last().getByRole("article")).toHaveCount(0);
  expect((await panel.locator(".nova-answer").last().innerText()).match(/General guidance/g)).toHaveLength(1);
  // A4. Even an original, well-formed decision must fail after the lesson.
  const stale=await page.request.post("/api/assistant/actions/"+proposal.id,{
    headers:{Origin:baseURL!,"X-Cart-CSRF":issued.request().headers()["x-cart-csrf"],"Idempotency-Key":randomUUID()},
    data:{turnId,proof:proposal.proof,expected:proposal.expected,decision:"confirm"},
  });
  expect(stale.status()).toBe(409);
  expect((await stale.json()).code).toBe("STALE");
  expect(await (await page.request.get("/api/cart")).json()).toMatchObject({revision:"0",lines:[],count:0});
  await expect(panel.getByRole("link",{name:"Inspect Classroom Talk"}).last()).toBeVisible();
  expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  const {violations}=await new AxeBuilder({page}).analyze();
  expect(violations.filter(v=>["critical","serious"].includes(v.impact??"")).map(v=>v.id)).toEqual([]);
  const other=await browser.newPage();
  await other.goto("/products");
  await expect(other.getByRole("button",{name:"Open cart, 0 items"})).toBeVisible();
  await other.getByRole("button",{name:"Guide",exact:true}).click();
  await expect(other.getByLabel("Invitation code")).toBeVisible();
  await other.close();
  fixture("stop");
  await panel.getByRole("button",{name:"Close Guide"}).click();
  // S1. The premium listing exposes 12 of 30 products on the first page.
  await page.locator(".scopes").getByRole("link",{name:"Keyboards"}).click();
  await page.getByRole("link",{name:"Inspect Signal 75"}).click();
  await expect(page.getByRole("dialog").getByRole("heading",{name:"Signal 75"})).toBeVisible();
});
