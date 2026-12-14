import {execFileSync} from "node:child_process";
import {test,expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

function fixture(command:"next-minute"|"stop") {
  execFileSync(process.execPath,["--env-file-if-exists=.env.local","--conditions=react-server","--import","tsx",
    "tests/guide-http/control.ts",command]);
}

test("A1–A4 select a displayed result, ask questions and review once on the release catalog",async({page})=>{
  test.setTimeout(100000);
  await page.goto("/products");
  const open=page.getByRole("button",{name:"Guide",exact:true});
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  const input=panel.getByLabel("Message Guide");
  const cart=page.getByRole("button",{name:/Open cart/});
  const review=panel.getByRole("region",{name:"Review addition"});
  const ask=async(message:string)=>{
    await input.fill(message);
    const done=page.waitForResponse(r=>r.url().endsWith("/api/assistant/turns"));
    await input.press("Enter");
    const response=await done;
    expect(response.status()).toBe(200);
    const result=await response.json();
    expect(result.simulated).toBe(true);
    await expect(panel.getByRole("status")).not.toContainText("Checking the catalog");
    return result;
  };
  await open.click();
  await expect(panel.getByText("Mock · offline")).toBeVisible();
  await panel.getByRole("checkbox").focus();
  await page.keyboard.press("Space");
  await expect(panel.getByRole("checkbox")).toBeChecked();
  await panel.getByLabel("Invitation code").fill(process.env.PW_HTTP_INVITE!);
  await expect(panel.getByRole("button",{name:"Redeem invitation"})).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();

  const gaming="I need a keyboard for gaming under 4000";
  await ask(gaming);
  const results=panel.getByRole("article");
  await expect(results).toHaveCount(2);
  await expect(results.nth(0)).toContainText("Signal 75");
  await expect(results.nth(1)).toContainText("Orbit 75");
  await expect(panel.locator(".result-number")).toHaveText(["Result 1","Result 2"]);
  for (const interest of ["I like the second one","I like the orbit 75 one"]) {
    const answer=await ask(interest);
    expect(answer.resultPosition).toBe(2);
    expect(answer.products[0].sku).toBe("KB-BLUE");
    await expect(panel.locator(".result-number").last()).toHaveText("Result 2");
    await expect(review).toHaveCount(0);
    await expect(cart).toHaveAccessibleName("Open cart, 0 items");
  }
  await ask("1");
  await expect(review).toContainText("KB-BLUE");
  await expect(review).toContainText("₹3,299.50");
  await expect(cart).toHaveAccessibleName("Open cart, 0 items");
  await review.getByRole("button",{name:"Confirm addition"}).press("Enter");
  await expect(cart).toHaveAccessibleName("Open cart, 1 item");
  await page.keyboard.press("Escape");
  await cart.click();
  await expect(page.locator(".subtotal")).toContainText("₹3,299.50");
  await expect(page.getByRole("button",{name:"Remove KB-BLUE"})).toBeVisible();
  await page.getByRole("button",{name:"Close cart"}).click();
  await page.setViewportSize({width:320,height:800});
  await open.click();
  fixture("next-minute");
  expect((await ask("the blue one")).kind).toBe("clarify");
  expect((await ask("Number three")).kind).toBe("clarify");
  expect((await ask("the cheaper one")).resultPosition).toBe(1);
  expect((await ask("The wireless one")).resultPosition).toBe(2);
  fixture("next-minute");
  expect((await ask("How much is it?")).text).toContain("₹3,299.50");
  expect((await ask("Number two")).resultPosition).toBe(2);
  expect((await ask("Add it to my cart")).text).toContain("How many blue Orbit 75");
  await ask("Just one");
  await expect(review).toContainText("KB-BLUE");
  const {violations}=await new AxeBuilder({page}).analyze();
  expect(violations.filter(v=>["critical","serious"].includes(v.impact??"")).map(v=>v.id)).toEqual([]);
  await review.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(review).toHaveCount(0);
  await expect(cart).toHaveAccessibleName("Open cart, 1 item");
  fixture("next-minute");
  await ask(gaming);
  await panel.getByRole("link",{name:"Inspect Orbit 75"}).last().click();
  await expect(page.getByRole("dialog",{name:"Product inspection"})).toBeVisible();
  await page.keyboard.press("Escape");
  await open.click();
  expect((await ask("How much is it?")).resultPosition).toBe(2);
  expect((await ask("Show the first")).products[0].sku).toBe("KB-SIGNAL");
  expect((await ask("the previous one")).products[0].sku).toBe("KB-BLUE");
  fixture("next-minute");
  await panel.getByRole("button",{name:"Reset"}).click();
  await expect(panel.getByText("What are you looking for?")).toBeVisible();
  await ask("keyboard for coding");
  expect((await ask("Add one Orbit 75")).text).toContain("Which colour");
  await expect(review).toHaveCount(0);
  await ask("the black one");
  await expect(review).toContainText("KB-BLACK");
  await review.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(cart).toHaveAccessibleName("Open cart, 1 item");
  fixture("stop");
});
