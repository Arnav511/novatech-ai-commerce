import {z} from "zod";
import type {Page} from "@playwright/test";
import type {GuideResult} from "@/domain/assistant";
import type {CartView} from "@/domain/cart";
import {expectations,product} from "./contract";
import {semanticDigest} from "@/services/assistant/semantic-digest";
import {examples,journey} from "./diagnostics";
import {development} from "./development";

// Closed list of synthetic scripts. No simulator, holdout or external text input.
export const pilots=["R01","C01","C04","N01"] as const;
export type Pilot=typeof pilots[number];
export const plan=(id:Pilot)=>expectations(id==="N01"?journey:development.find(s=>s.id===id)!);
export const ceiling=(id:Pilot)=>plan(id).filter(e=>e.event==="say").length*2*630000;
export type StepStatus={step:number;http?:number;code?:string;applicationRequestId?:string};
export type Metric={interpretation?:"passed"|"failed"|"untested";turn:number;ms:number;kind:string;skus:string[];revision:string;subtotal:string};
export function requireSafe(ok:unknown):asserts ok {
  if (!ok) throw Error("Stop and reconcile pilot");
}

// Drive only a fresh browser context where the operator personally accepted
// processing and redeemed the one-time invitation. No API tokens or proofs on disk.
export async function pilot(page:Page,id:Pilot,options:{
  observe?:(status:StepStatus)=>void;
  interpretation?:(turn:number,status:NonNullable<Metric["interpretation"]>)=>void;
  mode:"mock"|"live";beforeMessage:()=>Promise<void>;record:(metric:Metric)=>Promise<void>;
}) {
  const live=options.mode==="live";
  const origin=live?"http://127.0.0.1:3213":"http://127.0.0.1:3210";
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  const input=panel.getByLabel("Message Guide");
  const gate=async()=>{
    requireSafe(new URL(page.url()).origin===origin);
    const res=await page.request.get(origin+"/api/assistant/session",{maxRedirects:0});
    requireSafe(res.ok());
    const access=await res.json();
    requireSafe(access.mode===options.mode && access.expiresAt && Date.parse(access.expiresAt)>Date.now());
    return access.priorTurnId;
  };
  async function read():Promise<CartView> {
    const response=await page.request.get(origin+"/api/cart",{maxRedirects:0});
    requireSafe(response.ok());
    return response.json();
  }
  requireSafe(await gate()===null && (await read()).revision==="0");
  let review=false,index=0;
  for (const e of plan(id)) {
    options.observe?.({step:index+1});
    if (e.message) await options.beforeMessage();
    await gate();
    const start=performance.now();
    const confirming=e.event==="confirm";
    const response=page.waitForResponse(r=>r.url().startsWith(origin+"/api/assistant/"+(confirming?"actions/":"turns")) &&
      r.request().method()==="POST",{timeout:17000});
    if (confirming) {
      requireSafe(review);
      await panel.getByRole("button",{name:"Confirm addition",exact:true}).click();
      review=false;
    } else {
      requireSafe(e.event==="say" && e.message);
      await input.fill(e.message);
      await input.press("Enter");
    }
    const result=await response;
    const status:StepStatus={step:index+1,http:result.status()};
    if (!result.ok()) {
      const body=await result.json().catch(()=>null);
      const error=z.object({requestId:z.uuid(),code:z.enum(["TIMEOUT","INVALID","UNAVAILABLE","DISABLED","RATE",
        "BILLING","SIZE","BUSY","STALE","ACCESS","LIMIT","STOCK","PROOF","CANCELED"])}).safeParse(body);
      if (error.success) Object.assign(status,{code:error.data.code,applicationRequestId:error.data.requestId});
      options.observe?.(status);
      throw Error("Guide HTTP failure");
    }
    const reference=z.uuid().safeParse(result.headers()["x-guide-request-id"]);
    if (reference.success) status.applicationRequestId=reference.data;
    options.observe?.(status);
    const a:GuideResult & {semanticDigest?:string}=await result.json();
    const label=id==="N01"?examples[index]?.[1]:undefined;
    const interpretation=!label?undefined:!a.semanticDigest?"untested":
      a.semanticDigest===semanticDigest(label)?"passed":"failed";
    if (interpretation) options.interpretation?.(index+1,interpretation);
    const cart=await read(),ids=a.products.map(v=>v.sku);
    const money=(x:string)=>Number(x.replace(".",""));
    const expectedKind=({added:"added",quantity:"clarify",clarify:"clarify",cart:"cart",review:"proposal"} as Record<string,string>)[e.state]??"matches";
    requireSafe(a.simulated===!live && a.kind===expectedKind && !!a.mutation===e.write && !!a.proposal===e.proposal);
    requireSafe(cart.lines.length===Object.keys(e.cart).length && cart.lines.every(l=>l.included &&
      e.cart[l.sku]===l.quantity && l.unitPrice===product(l.sku).price) &&
      cart.revision===String(e.revision) && money(cart.subtotal)===e.subtotalPaise);
    if (a.kind==="matches") {
      requireSafe(JSON.stringify(ids)===JSON.stringify(e.sku?[e.sku]:e.order));
      requireSafe(a.products.every(v=>v.name===product(v.sku).name && v.stock===product(v.sku).stock && v.price===product(v.sku).price));
      if (e.sku) requireSafe(a.resultPosition===e.order.indexOf(e.sku)+1);
    }
    if (e.state==="quantity") requireSafe(/how many|quantity/i.test(a.text) && a.text.includes(product(e.sku!).name));
    if (a.kind==="cart") requireSafe(cart.lines.length?cart.lines.every(l=>a.text.includes(l.sku+" × "+l.quantity)) &&
      a.text.replaceAll(",","").includes(cart.subtotal):/empty/i.test(a.text));
    if (id==="N01" && e.state==="answer") requireSafe(a.text.includes("linear"));
    if (id==="N01" && e.state==="clarify") requireSafe(!a.products.length && !a.summary?.results.length);
    if (a.proposal) {
      const p=a.proposal,v=product(e.sku!);
      requireSafe(p.sku===v.sku && p.name===v.name && p.option===v.colour && p.quantity===e.quantity &&
        p.unitPrice===v.price && p.stock===v.stock && p.expected===cart.revision &&
        p.resultingQuantity===e.quantity && money(p.lineTotal)===v.paise*e.quantity && Date.parse(p.expiresAt)>Date.now());
      const box=panel.getByRole("region",{name:"Review addition"});
      await box.waitFor({state:"visible"});
      const content=(await box.innerText()).replaceAll(",","");
      requireSafe(content.includes(p.sku) && content.includes(p.unitPrice));
      review=true;
    }
    await options.record({interpretation,turn:++index,ms:Math.round(performance.now()-start),kind:a.kind,skus:ids,
      revision:cart.revision,subtotal:cart.subtotal});
  }
}
