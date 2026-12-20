import {execFileSync} from "node:child_process";
import {test,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import type {GuideResult} from "@/domain/assistant";

function fixture(command:"next-minute"|"stop") {
  execFileSync(process.execPath,["--env-file-if-exists=.env.local","--conditions=react-server","--import","tsx",
    "tests/guide-http/control.ts",command]);
}

test("A1 A2 A4 Q2 verified reasons, changed priorities, value, recovery and cart isolation",async({page,browser})=>{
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
  await expect(note).toContainText(/Swift 60.*gaming.*costs less/);
  const preference=await ask("I prefer lighter mice.");
  expect(preference.advice?.sku).toBe("MS-AIM");
  await expect(note).toContainText(/Aim 54.*54 g.*₹3,600.00/);
  expect((await ask("Is the expensive one worth it?")).text).toContain("6 g lighter");
  expect((await ask("What is the DPI of the second mouse?")).text).toContain("DPI 16000");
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
  await expect(panel.getByRole("region",{name:"Review addition"})).toHaveCount(0);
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
});
