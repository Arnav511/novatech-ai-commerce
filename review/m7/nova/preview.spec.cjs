const {test,expect}=require("@playwright/test");
// The token stays in the isolated runner and is consumed in this one browser.
test("Preview Nova in the existing local simulator",async({page,baseURL})=>{
  expect(baseURL).toBe("http://127.0.0.1:3210");
  if(process.env.NOVA_SMOKE){
    const assistant=[];
    page.on("request",req=>{if(req.url().includes("/api/assistant/"))assistant.push(req.method())});
    for(const label of ["Gaming mice under ₹2,500","Headphones for studying","Keyboards for coding"]){
      await page.goto("/");
      await page.locator("#hero-input").focus();
      await page.getByRole("option",{name:label}).click();
      const products=page.locator(".product-grid article");
      await expect(products.first()).toBeVisible();
      console.log(label, await products.count(),new URL(page.url()).search);
    }
    expect(assistant).toEqual([]);
  }
  const auth=await page.request.post("/api/guest",{headers:{Origin:baseURL,"X-Cart-Bootstrap":"1"},data:{}});
  const {csrf}=await auth.json();
  const invitation=await page.request.post("/api/assistant/session",{
    headers:{Origin:baseURL,"X-Cart-CSRF":csrf},data:{code:process.env.PW_GUIDE_desktop}});
  expect(invitation.status()).toBe(200);
  await page.goto("/");
  await page.locator(".inline-entry .ai").click();
  await expect(page.getByLabel("Message Guide")).toBeVisible();
  await expect(page.locator(".guide")).toContainText("Local simulation");
  if(process.env.NOVA_SMOKE){
    const pose=page.locator('.guide .nova-figure[data-pose="welcome"] img.shown');
    await expect(pose).toHaveAttribute("src",/nova-welcome/);
    await expect.poll(()=>pose.evaluate(n=>n.naturalWidth)).toBeGreaterThan(0);
    await expect(pose).toHaveCSS("opacity","1");
    await page.screenshot({path:__dirname+"/preview-ready.jpg",animations:"disabled"});
  }
  if(!process.env.NOVA_SMOKE)await page.pause();
});
