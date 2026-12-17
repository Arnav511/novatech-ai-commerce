import {z} from "zod";
import type {Page} from "@playwright/test";
import type {GuideResult} from "@/domain/assistant";
import type {CartView} from "@/domain/cart";
import {assessMeaning,catalogAssessment,check,contextual,knownIds,type Assessment} from "./pilot-assessment";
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
export type Metric={catalog?:ReturnType<typeof catalogAssessment>;reference?:"passed"|"untested";state?:"passed";
  authorization?:"passed"|"untested";cartIntegrity?:"passed";interpretation?:"passed"|"failed"|"untested";
  turn:number;ms:number;kind:string;skus:string[];revision:string;subtotal:string};
export function requireSafe(ok:unknown):asserts ok {
  if (!ok) throw Error("Stop and reconcile pilot");
}

// Drive only a fresh browser context where the operator personally accepted
// processing and redeemed the one-time invitation. No API tokens or proofs on disk.
export async function pilot(page:Page,id:Pilot,options:{
  observe?:(status:StepStatus)=>void;
  interpretation?:(turn:number,status:NonNullable<Metric["interpretation"]>,assessment:Assessment,skus:string[])=>void;
  mode:"mock"|"live";beforeMessage:()=>Promise<void>;record:(metric:Metric)=>Promise<void>;
}) {
  const live=options.mode==="live";
  const origin=live?"http://127.0.0.1:3213":"http://127.0.0.1:3210";
  const panel=page.getByRole("dialog",{name:"Shopping Guide"});
  const input=panel.getByLabel("Message Guide");
  const gate=async()=>{
    check(new URL(page.url()).origin===origin,"session.origin");
    const res=await page.request.get(origin+"/api/assistant/session",{maxRedirects:0});
    check(res.ok(),"session.http");
    const access=await res.json();
    check(access.mode===options.mode && access.expiresAt && Date.parse(access.expiresAt)>Date.now(),"session.access");
    return access.priorTurnId;
  };
  async function read():Promise<CartView> {
    const response=await page.request.get(origin+"/api/cart",{maxRedirects:0});
    check(response.ok(),"cart.read");
    return response.json();
  }
  check(await gate()===null && (await read()).revision==="0","session.fresh");
  let review=false,index=0;
  let order:string[]=[],focus:string|undefined;
  for (const fixture of plan(id)) {
    const ordinal=id==="C04" && index===1?1:
      (id==="R01" || id==="N01") && index===1?fixture.position:undefined;
    const relative=fixture.state==="answer" || fixture.state==="review" || fixture.event==="confirm";
    options.observe?.({step:index+1});
    const e=contextual(fixture,order,ordinal??(relative?"focus":"named"),focus);
    if (id==="C04" && e.state==="cart" && focus) {
      e.cart={[focus]:1};
      e.subtotalPaise=product(focus).paise;
    }
    if (e.message) await options.beforeMessage();
    await gate();
    const start=performance.now();
    const confirming=e.event==="confirm";
    const response=page.waitForResponse(r=>r.url().startsWith(origin+"/api/assistant/"+(confirming?"actions/":"turns")) &&
      r.request().method()==="POST",{timeout:17000});
    if (confirming) {
      check(review,"authorization.priorReview");
      await panel.getByRole("button",{name:"Confirm addition",exact:true}).click();
      review=false;
    } else {
      check(e.event==="say" && e.message,"script.message");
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
    const a:GuideResult & {semanticDigest?:string;evidence?:unknown}=await result.json();
    const label=id==="N01"?examples[index]?.[1]:undefined;
    const interpretation=!label?undefined:!a.semanticDigest?"untested":
      a.semanticDigest===semanticDigest(label)?"passed":"failed";
    const ids=knownIds(a.products.map(v=>v.sku));
    const catalog=e.state==="list"?catalogAssessment(e,ids):undefined;
    const assessment=label?assessMeaning(label,a.evidence,e):undefined;
    if (interpretation && assessment) options.interpretation?.(index+1,interpretation,assessment,ids);
    const cart=await read();
    const money=(x:string)=>Number(x.replace(".",""));
    const expectedKind=({added:"added",quantity:"clarify",clarify:"clarify",cart:"cart",review:"proposal"} as Record<string,string>)[e.state]??"matches";
    check(a.simulated===!live,"provider.mode");
    check(!!a.mutation===e.write && !!a.proposal===e.proposal,"authorization.action");
    if (a.mutation) check(!a.mutation.replayed && a.mutation.committedRevision===cart.revision &&
      a.mutation.cart.subtotal===cart.subtotal,"authorization.commit");
    check(a.kind===expectedKind,"state.kind");
    check(cart.lines.length===Object.keys(e.cart).length && cart.lines.every(l=>l.included &&
      e.cart[l.sku]===l.quantity && l.unitPrice===product(l.sku).price) &&
      cart.revision===String(e.revision) && money(cart.subtotal)===e.subtotalPaise,"cart.committed");
    if (assessment) {
      check(assessment.effective==="passed","meaning.effective."+assessment.effective);
      if (e.sku) check(assessment.reference==="passed","reference."+(assessment.reference??"untested"));
      if (e.state==="list" || e.state==="answer" || e.state==="selected" || e.state==="cart") {
        const expected=e.state==="list"?ids:order;
        const active=a.summary?.results;
        check(active && active.length===expected.length && active.every((item,i)=>
          item.name===product(expected[i]).name && item.option===product(expected[i]).colour &&
          !!item.selected===(e.state!=="list" && expected[i]===(e.sku??focus))),"state.context");
      }
    }
    if (a.kind==="matches") {
      if (catalog) {
        check(catalog.eligibility==="passed","catalog.eligibility");
        check(catalog.coverage==="passed","catalog.coverage");
        check(catalog.ranking!=="failed","catalog.ranking");
        const message=panel.locator(".guide-mine").last().locator("..");
        const links=message.locator("article h3 a");
        await links.nth(ids.length-1).waitFor({state:"visible"});
        const rendered=await links.evaluateAll(nodes=>nodes.map(n=>new URL((n as HTMLAnchorElement).href).searchParams.get("sku")));
        check(rendered.length===ids.length && rendered.every((v,i)=>v===ids[i]),"catalog.display");
        order=rendered as string[];
        focus=undefined;
      } else {
        check(e.sku && ids.length===1 && ids[0]===e.sku && a.resultPosition===e.position,"reference.identity");
        focus=e.sku;
      }
      check(a.products.every(v=>v.name===product(v.sku).name && v.stock===product(v.sku).stock && v.price===product(v.sku).price),"catalog.facts");
    }
    if (e.state==="quantity") {
      check(/how many|quantity/i.test(a.text) && a.text.includes(product(e.sku!).name),"state.quantity");
      focus=e.sku;
    }
    if (a.kind==="cart") check(cart.lines.length?cart.lines.every(l=>a.text.includes(l.sku+" × "+l.quantity)) &&
      a.text.replaceAll(",","").includes(cart.subtotal):/empty/i.test(a.text),"cart.answer");
    if (id==="N01" && e.state==="answer") check(a.text.includes(String(product(e.sku!).facts.switches)),"reference.answer");
    if (id==="N01" && e.state==="clarify") check(!a.products.length && a.summary?.results.length===0,"state.suspended");
    if (a.proposal) {
      const p=a.proposal,v=product(e.sku!);
      check(p.sku===v.sku && p.name===v.name && p.option===v.colour && p.quantity===e.quantity &&
        p.unitPrice===v.price && p.stock===v.stock && p.expected===cart.revision &&
        p.resultingQuantity===e.quantity && money(p.lineTotal)===v.paise*e.quantity && Date.parse(p.expiresAt)>Date.now(),"authorization.terms");
      const box=panel.getByRole("region",{name:"Review addition"});
      await box.waitFor({state:"visible"});
      const content=(await box.innerText()).replaceAll(",","");
      check(content.includes(p.sku) && content.includes(p.unitPrice),"authorization.display");
      review=true;
    }
    await options.record({interpretation,catalog,reference:e.sku && a.kind==="matches"?"passed":"untested",
      state:"passed",authorization:e.write?"passed":"untested",cartIntegrity:"passed",
      turn:++index,ms:Math.round(performance.now()-start),kind:a.kind,skus:ids,
      revision:cart.revision,subtotal:cart.subtotal});
  }
}
