import { expect, test } from "@playwright/test";

test("S1 Q3 visual states and development glow", async ({page}) => {
  test.setTimeout(120000);
  const warnings: string[] = [];
  page.on("console", message => {
    if (/different aspect ratio|tree hydrated/i.test(message.text())) warnings.push(message.text());
  });
  await page.goto("/");
  await page.addStyleTag({content:"nextjs-portal{display:none!important}"});
  const capture = async (name:string, fullPage=false) => {
    await page.evaluate(() => Promise.all(Array.from(document.images, image => {
      const preload = new Image();
      preload.src = image.currentSrc || image.src;
      return preload.decode();
    })));
    await page.screenshot({path:"review/m3.1/refined/"+name+".png", fullPage, animations:"disabled"});
  };
  const menu = page.getByRole("button",{name:"Shop",exact:true});
  for (const [width,height] of [[1920,1080],[1440,900],[1280,800],[768,1024],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{ window.scrollTo(0,0); (document.activeElement as HTMLElement)?.blur(); });
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await capture("home-"+width);
    if(width>=1280) await capture("full-"+width,true);
    await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
    const bottom = await page.locator(".purpose").last().evaluate(el=>el.getBoundingClientRect().bottom);
    expect(bottom).toBeLessThan(await page.locator(".dock").evaluate(el=>el.getBoundingClientRect().top));
    await page.evaluate(()=>window.scrollTo(0,0));
    if(width===1440 || width===390){
      await menu.click();
      await capture("menu-"+width);
      await page.keyboard.press("Escape");
    }
  }
  await page.setViewportSize({width:1440,height:900});
  const dock = page.locator(".dock");
  const before = await dock.boundingBox();
  await page.getByText("Glow on",{exact:true}).click();
  await expect(dock).toHaveCSS("box-shadow","none");
  expect(await dock.boundingBox()).toEqual(before);
  await capture("glow-off");
  await page.getByText("Glow off",{exact:true}).click();
  await expect(dock).not.toHaveCSS("box-shadow","none");
  await capture("glow-on");
  for(const name of ["Productivity","Audio","Accessories"]){
    await page.getByRole("button",{name,exact:true}).click();
    await expect(page.getByAltText(name+" showcase illustration")).toBeVisible();
    await capture(name);
  }
  const tiles = page.locator(".home .tile");
  await tiles.nth(1).hover();
  await capture("hover");
  await page.keyboard.press("Tab");
  await tiles.nth(2).focus();
  await expect(tiles.nth(2)).toBeFocused();
  await capture("focus");
  await page.mouse.move(0,0);
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await expect(page.locator("header")).toHaveClass(/scrolled/);
  await capture("scrolled");
  expect(warnings).toEqual([]);
});
