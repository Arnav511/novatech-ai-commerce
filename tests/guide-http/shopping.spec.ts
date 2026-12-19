import {execFileSync} from "node:child_process";
import {expect,test} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

function fixture(command:"next-minute"|"disable"|"stop") {
  execFileSync(process.execPath,["--env-file-if-exists=.env.local","--conditions=react-server","--import","tsx",
    "tests/guide-http/control.ts",command]);
}

test.afterEach(()=>fixture("stop"));

test("M8.2D A1–A4 Q1–Q3 Q5 offline Responses, explicit consent and emergency stop",async({page,baseURL})=>{
  test.setTimeout(120000);
  const code=process.env.PW_HTTP_INVITE!;
  const api=page.request;
  const guest=await api.post("/api/guest",{headers:{Origin:baseURL!,"X-Cart-Bootstrap":"1"},data:{}});
  const {csrf}=await guest.json();
  const headers={Origin:baseURL!,"X-Cart-CSRF":csrf};
  for (const data of [{code},{code,consent:false}]) {
    expect((await api.post("/api/assistant/session",{headers,data})).status()).toBe(422);
  }
  await page.goto("/products");
  const guide=page.getByRole("button",{name:"Guide",exact:true});
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  const input=panel.getByLabel("Message Guide");
  const cart=page.getByRole("button",{name:/Open cart/});
  const reset=panel.getByRole("button",{name:"Reset"});
  async function check() {
    const {violations}=await new AxeBuilder({page}).analyze();
    expect(violations.filter(v=>["serious","critical"].includes(v.impact??"")).map(v=>v.id)).toEqual([]);
    expect(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  }
  async function ask(message:string,status=200) {
    await input.fill(message);
    const reply=page.waitForResponse(r=>r.url().endsWith("/api/assistant/turns"));
    await input.press("Enter");
    const response=await reply;
    expect(response.status()).toBe(status);
    if (status===200) expect((await response.json()).simulated).toBe(true);
    await expect(panel.getByRole("status")).not.toContainText("Checking the catalog");
  }
  await guide.focus();
  await page.keyboard.press("Enter");
  await expect(panel.getByText("Mock · offline")).toBeVisible();
  await expect(panel.getByRole("button",{name:"Redeem invitation"})).toBeDisabled();
  await check();
  await panel.getByRole("checkbox",{name:/external processing by OpenAI/}).focus();
  await page.keyboard.press("Space");
  await panel.getByLabel("Invitation code").fill(code);
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
  await test.step("Owner regression: resolve a missing quantity and confirm exactly once",async()=>{
    await ask("I need a keyboard for coding under 4000");
    await ask("Add this to my cart");
    await expect(panel.getByText(/How many.*blue Orbit 75/i).first()).toBeVisible();
    await ask("Just one");
    const review=panel.getByRole("region",{name:"Review addition"});
    await expect(review).toContainText("KB-BLUE");
    await expect(review).toContainText("₹3,299.50");
    await expect(cart).toHaveAccessibleName("Open cart, 0 items");
    await review.getByRole("button",{name:"Confirm addition"}).press("Enter");
    await expect(cart).toHaveAccessibleName("Open cart, 1 item");
    await reset.click();
    await expect(panel.getByText("What are you looking for?")).toBeVisible();
    await page.keyboard.press("Escape");
    await cart.click();
    await page.getByRole("button",{name:"Remove KB-BLUE"}).click();
    await expect(page.getByText("Your cart is empty")).toBeVisible();
    await page.getByRole("button",{name:"Close cart"}).click();
    await guide.click();
    fixture("next-minute");
  });
  await test.step("Change the variant on a review and abandon it without a write",async()=>{
    await ask("keyboard for coding");
    await ask("Could you put one of those in my cart?");
    const review=panel.getByRole("region",{name:"Review addition"});
    await expect(review).toContainText("KB-BLUE");
    await ask("Actually, make it the black one.");
    await expect(review).toContainText("KB-BLACK");
    await expect(review).toContainText("₹4,299.00");
    await ask("Never mind");
    await expect(review).toHaveCount(0);
    await expect(cart).toHaveAccessibleName("Open cart, 0 items");
    await reset.click();
    await expect(panel.getByText("What are you looking for?")).toBeVisible();
    fixture("next-minute");
  });
  await ask("I need a keyboard for coding under ₹4,000.");
  await ask("Wireless only.");
  await ask("Show the first");
  await panel.getByRole("link",{name:"Inspect Orbit 75"}).last().click();
  const inspection=page.getByRole("dialog",{name:"Product inspection"});
  await expect(inspection.getByRole("radio",{name:"Blue"})).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(inspection).toHaveCount(0);
  await guide.click();
  await ask("Add one of the first result");
  await expect(panel.getByText(/Added 1 × Orbit 75/).first()).toBeVisible();
  fixture("next-minute");
  await ask("Show my cart");
  await expect(panel.getByText(/KB-BLUE × 1/).first()).toBeVisible();
  await reset.click();
  await expect(panel.getByText("What are you looking for?")).toBeVisible();
  await page.setViewportSize({width:320,height:800});
  await ask("office mice");
  await ask("Add that");
  await expect(panel.getByText(/Which item/).first()).toBeVisible();
  await ask("wireless with quiet clicks under 1800");
  fixture("next-minute");
  await ask("Review one of the first result");
  const confirm=panel.getByRole("button",{name:"Confirm addition"});
  await expect(panel.getByRole("region",{name:"Review addition"})).toContainText("MS-HUSH");
  await check();
  await panel.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(panel.getByText(/Canceled. Your cart/).first()).toBeVisible();
  await expect(cart).toHaveAccessibleName("Open cart, 1 item");
  await ask("Review one of the first result");
  await confirm.press("Enter");
  await expect(panel.getByText(/Added 1 × Hush 70/).first()).toBeVisible();
  await expect(cart).toHaveAccessibleName("Open cart, 2 items");
  await reset.click();
  await expect(panel.getByText("What are you looking for?")).toBeVisible();
  await ask("headphones under 10");
  await expect(panel.getByText(/No available variant/).first()).toBeVisible();
  await reset.click();
  await expect(panel.getByText("What are you looking for?")).toBeVisible();
  await ask("music headphones",503);
  await expect(panel.getByRole("status")).toContainText("unavailable");
  await reset.click();
  await expect(input).toBeFocused();
  fixture("disable");
  await ask("Add one KB-BLUE",503);
  await page.keyboard.press("Escape");
  await guide.click();
  await expect(panel.getByText(/currently disabled/)).toBeVisible();
  await page.keyboard.press("Escape");
  await cart.click();
  await expect(page.locator(".subtotal")).toContainText("₹5,098.50");
  await page.getByRole("button",{name:"Increase KB-BLUE"}).click();
  await expect(page.locator(".subtotal")).toContainText("₹8,398.00");
});
