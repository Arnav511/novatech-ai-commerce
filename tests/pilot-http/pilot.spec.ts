import {execFileSync} from "node:child_process";
import {expect,test} from "@playwright/test";
import {pilot,type Metric} from "../conversations/pilot";

test("A1–A4 rehearse the restricted R01 script with offline browser accounting",async({page})=>{
  test.setTimeout(120000);
  await page.goto("/products");
  await page.getByRole("button",{name:"Guide",exact:true}).click();
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  await expect(panel.getByText("Mock · offline")).toBeVisible();
  await panel.getByRole("checkbox").focus();
  await page.keyboard.press("Space");
  await expect(panel.getByRole("checkbox")).toBeChecked();
  await panel.getByLabel("Invitation code").fill(process.env.PW_HTTP_INVITE!);
  await page.keyboard.press("Enter");
  await expect(panel.getByLabel("Message Guide")).toBeFocused();
  const metrics:Metric[]=[];
  const control=(cmd:string)=>execFileSync(process.execPath,["--env-file-if-exists=.env.local",
    "--conditions=react-server","--import","tsx","tests/guide-http/control.ts",cmd]);
  let n=0;
  try {
    const diagnostics:Metric[]=[];
    await pilot(page,"N01",{mode:"mock",beforeMessage:async()=>{if (++n===5) control("next-minute");},
      record:async m=>{diagnostics.push(m);}});
    expect(diagnostics.map(m=>m.interpretation)).toEqual(Array(6).fill("passed"));
    expect(diagnostics.map(m=>m.revision)).toEqual(Array(6).fill("0"));
    expect(diagnostics.every(m=>m.authorization==="untested" && m.cartIntegrity==="passed")).toBe(true);
    expect(diagnostics.filter(m=>m.reference==="passed")).toHaveLength(2);
    control("next-minute");
    n=0;
    await panel.getByRole("button",{name:"Reset"}).click();
    await expect(panel.getByText("What are you looking for?")).toBeVisible();
    await pilot(page,"R01",{mode:"mock",beforeMessage:async()=>{if (++n===5) control("next-minute");},
      record:async m=>{metrics.push(m);}});
    expect(metrics.map(m=>m.revision)).toEqual(["0","0","0","0","1","1"]);
    expect(metrics.at(-1)?.subtotal).toBe("3299.50");
    expect(metrics.filter(m=>m.authorization==="passed")).toHaveLength(1);
    expect(n).toBe(5);
  } finally {control("stop");}
});
