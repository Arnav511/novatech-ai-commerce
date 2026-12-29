import { expect, test, type Page } from "@playwright/test";

const scenes=[
  ["Gaming","Future","Your Setup","Shop smarter"],
  ["Productivity","Find","Your Flow","Build a workspace"],
  ["Audio","Feel","Every Beat","Explore headphones"],
  ["Accessories","Fine-tune","Your Desk","Discover keyboards"],
] as const;

const selector=(page:Page,index:number)=>page.locator(".switches").getByRole("button",{name:scenes[index][0],exact:true});

async function coherent(page:Page,index:number) {
  const [name,first,second,description]=scenes[index];
  await expect(selector(page,index)).toHaveAttribute("aria-pressed","true");
  await expect(page.locator(".switches [aria-pressed=true]")).toHaveCount(1);
  await expect(page.locator(".hero h1")).toHaveText(first+second);
  await expect(page.locator('.scene-lines[aria-hidden=false] .lede')).toContainText(description);
  const image=page.locator('.nt-showcase-products[aria-hidden=false] img');
  await expect(image).toHaveAttribute("alt",name+" showcase illustration");
  await expect(image).toHaveAttribute("src",index ? new RegExp("/show-"+index+"\\.webp$") : /hero-gaming/);
  await expect.poll(()=>image.evaluate(el=>(el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator(".nt-showcase-deck")).toHaveAttribute("aria-hidden",String(index!==0));
}

test("M7.1 S1 C6 manual switching, cached returns and rapid reversals stay synchronized",async({page})=>{
  await page.goto("/");
  await coherent(page,0);
  await page.locator("#hero-input").fill("Orbit");
  const search=page.locator(".inline-entry");
  const y=(await search.boundingBox())!.y;
  for(const i of [1,2,3,2,2,3,0]){
    await selector(page,i).click();
    await coherent(page,i);
    expect((await search.boundingBox())!.y).toBeCloseTo(y,0);
  }
  // Dispatch in a single turn, then interrupt the next transition by keyboard.
  await page.locator(".switches button").evaluateAll(buttons=>{
    for(const i of [3,2,1,0,2,3,1]) (buttons[i] as HTMLButtonElement).click();
  });
  await coherent(page,1);
  await selector(page,2).press("Enter");
  await coherent(page,2);
  await expect(selector(page,2)).toBeFocused();
  await expect(page.locator("#hero-input")).toHaveValue("Orbit");
  await expect(page.locator('.nt-showcase-products[aria-hidden=false]')).toHaveCSS("opacity","1");
});

test("M7.1 S1 Q5 slow or failed artwork keeps the last complete scene and can recover",async({page})=>{
  let resume!:()=>void;
  const held=new Promise<void>(resolve=>{resume=resolve;});
  await page.route("**/show-2.webp",async route=>{await held;await route.continue();},{times:1});
  await page.goto("/");
  try {
    await selector(page,2).click();
    await expect(selector(page,2)).toHaveAttribute("aria-busy","true");
    await coherent(page,0);
    await selector(page,3).click();
    await coherent(page,3);
  } finally { resume(); }
  await page.getByAltText("Audio showcase illustration").evaluate(img=>(img as HTMLImageElement).decode());
  await coherent(page,3);
  await selector(page,2).click();
  await coherent(page,2);
  await page.route("**/show-1.webp",route=>route.abort(),{times:1});
  await selector(page,1).click();
  await expect(page.locator(".scene-error")).toContainText("Productivity unavailable");
  await coherent(page,2);
  await selector(page,1).click();
  await coherent(page,1);
  await expect(page.locator(".scene-error")).toHaveCount(0);
});

test.describe("M7.1 Q3 touch",()=>{
  test.use({hasTouch:true,reducedMotion:"reduce"});
  test("manual taps change scenes without motion or persistent pointer depth",async({page})=>{
    await page.goto("/");
    for(const i of [2,3,2]){
      await selector(page,i).tap();
      await coherent(page,i);
    }
    await expect(page.locator(".home [data-depth]")).toHaveCount(0);
    expect(await page.locator(".hero").evaluate(el=>el.getAnimations({subtree:true}).length)).toBe(0);
  });
});
