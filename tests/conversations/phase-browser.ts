import type {Browser,Page} from "@playwright/test";
import {z} from "zod";
import type {GuideResult} from "@/domain/assistant";
import type {CartView} from "@/domain/cart";
import {evidenceSchema,type Evidence} from "@/domain/guide-diagnostic";
import {eventLimit,type Phase} from "@/services/assistant/phase-policy";
import {displayed,product,type Criteria,type Expected} from "./contract";
import {catalogAssessment,check,knownIds,PilotFailure} from "./pilot-assessment";
import {classification,scripts,sequence} from "./phases";
import {phaseFixture} from "./phase-labels";
import {semanticDigest} from "@/services/assistant/semantic-digest";

export type Meter={cost:number;attempts:number;generations:number;undispatched:number;unresolved:number};
export function delta(previous:Meter,now:Meter,text:boolean) {
  const cost=now.cost-previous.cost,gen=now.generations-previous.generations,attempts=now.attempts-previous.attempts;
  const undispatched=now.undispatched-previous.undispatched;
  check(previous.unresolved===0 && now.unresolved===0 && [cost,gen,attempts,undispatched].every(Number.isSafeInteger) &&
    undispatched>=0 && attempts===gen+undispatched &&
    (text?attempts>=gen && attempts<=3 && gen>=0 && gen<=2 && cost>=0 && cost<=gen*eventLimit/2 &&
      (gen===0)===(cost===0):cost===0 && attempts===0 && gen===0),"accounting.delta");
  return {cost,gen,attempts,undispatched};
}

// Only take bounded counts from the matching local operation. No trace identifiers,
// raw errors or provider metadata cross into the phase journal.
export function reconcileTrace(raw:unknown,usage:ReturnType<typeof delta>) {
  const data=z.object({version:z.literal("operations-v2"),events:z.array(z.object({
    stage:z.string(),settlement:z.enum(["metered","undispatched","uncertain"]).optional(),
    usageId:z.uuid().optional(),attempt:z.int().positive().optional(),elapsed:z.int().nonnegative(),
  })).max(64)}).safeParse(raw);
  check(data.success,"measurement.trace");
  const events=data.data.events;
  // A duplicated settlement must not compensate for a missing one. Check
  // sequential attempt boundaries locally, discarding the IDs afterwards.
  const seen=new Set<string>();
  let current:string|undefined,counts=0,valid=0,dispatches=0;
  let step:"reserved"|"counted"|"validated"|"sent"="reserved";
  for (const e of events) {
    switch(e.stage) {
      case "reserve":
        check(!current && e.usageId && !seen.has(e.usageId) && e.attempt===seen.size+1,"accounting.trace");
        current=e.usageId;
        seen.add(current);
        step="reserved";
        break;
      case "count":
        check(current && step==="reserved","accounting.trace");
        counts++;
        step="counted";
        break;
      case "countValid":
        check(current && step==="counted","accounting.trace");
        valid++;
        step="validated";
        break;
      case "dispatch":
        check(current && step==="validated","accounting.trace");
        dispatches++;
        step="sent";
        break;
      case "settle":
        check(current && e.usageId===current && e.attempt===seen.size &&
          e.settlement===(step==="sent"?"metered":"undispatched"),"accounting.trace");
        current=undefined;
        break;
    }
  }
  check(!current && events.at(-1)?.stage==="result" && seen.size===usage.attempts &&
    dispatches===usage.gen && seen.size-dispatches===usage.undispatched,"accounting.trace");
  return {counts,valid,dispatches,serverMs:events.at(-1)!.elapsed};
}

function requirements(c:Criteria,s:Evidence["effective"]) {
  const category={mice:"mouse",headphones:"headphones",keyboards:"keyboard"}[c.category];
  return !!s && s.category===category && s.keywords.length===1 && s.keywords[0]===c.purpose && s.min===null &&
    s.max===(c.under??c.max)?.toFixed(2) && s.maxInclusive===!c.under &&
    s.conditions.length===Number(!!c.maxWeight)+Number(!!c.prefer) &&
    (!c.maxWeight || s.conditions.some(x=>x.code==="weight" && x.operator==="lt" && x.strength==="required" &&
      x.values.join()===String(c.maxWeight))) &&
    (!c.prefer || s.conditions.some(x=>x.code==="color" && x.operator==="eq" && x.strength==="preferred" &&
      x.values.join()===c.prefer));
}

type Result=GuideResult & {evidence?:unknown;semanticDigest?:unknown};
type Log={stage?:string;usage?:ReturnType<typeof delta>;http?:number;evidence?:Evidence;skus?:string[];
  pauseMs?:number;preflightMs?:number;secondary?:string;operation?:ReturnType<typeof reconcileTrace>;
  raw?:"exact"|"discrepancy"|"untested";
  catalog?:ReturnType<typeof catalogAssessment>;effective?:"passed"|"failed"|"untested";ms?:number;
  cart?:"passed";action?:"confirm"|"cancel"|"lookup";clarification?:"expected"|"unexpected"};
type Options={mode:"mock"|"live";phase:Phase;independent:boolean;tokens:string[];codes:string[];
  trace?:(id:string)=>unknown;
  decision:(id:string,state:"confirm"|"cancel")=>Promise<void>;
  meter:()=>Promise<Meter>;pause:()=>Promise<void>;record:(i:number,j:number,log:Log,status:string)=>void};
const match=(cart:CartView,e:Expected)=>cart.revision===String(e.revision) &&
  cart.subtotal===(e.subtotalPaise/100).toFixed(2) && cart.lines.length===Object.keys(e.cart).length &&
  cart.lines.every(l=>l.included && e.cart[l.sku]===l.quantity && l.unitPrice===product(l.sku).price);

// Measurement v6. A quantity question is a specific open slot, not a
// keyword. Derive the expected identity from the independent release oracle.
export function asksQuantity(sku:string,a:Pick<Result,"kind"|"missingQuantity"|"proposal"|"mutation">,visible:string) {
  const v=product(sku),item=a.missingQuantity;
  if (!item || item.sku!==sku || item.name!==v.name || item.option!==v.colour ||
      a.kind!=="clarify" || a.proposal || a.mutation) return false;
  const words=visible.toLowerCase().replace(/\s+/g," ").trim();
  const identifies=words.includes(v.name.toLowerCase()) && words.includes(v.colour.toLowerCase()) ||
    words.toUpperCase().split(/[^A-Z0-9-]+/).includes(sku);
  return identifies && !/\b(added|confirmed|already|not|don't)\b/.test(words) &&
    (/\b(how many|what (?:quantity|number of (?:items|units|copies))|how many units)\b[^?]*\?/.test(words) ||
      /\b(enter|tell me|specify|choose|provide) (?:a |the |your )?(?:quantity|number of units)\b/.test(words));
}

async function assess(page:Page,e:Expected,a:Result,order:string[],log:Log) {
  const ids=knownIds(a.products.map(v=>v.sku));
  log.skus=ids;
  log.raw="untested";
  if (a.evidence!==undefined || a.semanticDigest!==undefined) {
    const parsed=evidenceSchema.safeParse(a.evidence);
    check(parsed.success && z.string().regex(/^[a-f0-9]{64}$/).safeParse(a.semanticDigest).success,"privacy.evidence");
    log.evidence=parsed.data;
    const label=e.message && phaseFixture(e.message);
    if (label) log.raw=a.semanticDigest===semanticDigest(label)?"exact":"discrepancy";
  }
  const listing=e.state==="list" || e.state==="none";
  if (listing) check(log.evidence,"measurement.missingRequirements");
  if (e.hard && log.evidence && !["blocked","clarify"].includes(e.state)) {
    log.effective=requirements(e.hard,log.evidence.effective)?"passed":"failed";
  } else log.effective="untested";
  const clarify=["quantity","clarify","blocked"].includes(e.state);
  if (a.kind==="clarify") log.clarification=clarify?"expected":"unexpected";
  if (e.state==="clarify" && a.kind==="clarify") {
    check(/which item|choose a result/i.test(a.text) && a.summary?.results.every(v=>!v.selected) &&
      a.summary.results.length===order.length,"state.selection");
  }
  check(log.effective!=="failed","semantic.requirements");
  check(log.clarification!=="unexpected","state.unexpectedClarification");
  check(!clarify || a.kind==="clarify" && !ids.length,"state.missingClarification");
  if (e.state==="quantity" || e.fact==="dpi") {
    const visible=page.locator(".guide-mine").last().locator("..").locator("p:not(.guide-mine)").first();
    await visible.waitFor({state:"visible"});
    const rendered=await visible.innerText();
    check(rendered.trim()===a.text.trim(),"state.display");
    if (e.state==="quantity") check(asksQuantity(e.sku!,a,rendered),"state.quantity");
  }
  if (e.state==="blocked") check(/purchasing is unavailable/i.test(a.text),"state.purchase");
  if (e.state==="cart") check(a.kind==="cart" && a.text.includes("KB-BLUE × 1") &&
    a.text.replaceAll(",","").includes(product("KB-BLUE").price),"cart.read");
  if (!listing && !["selected","answer"].includes(e.state)) return;
  check(a.products.every(v=>v.name===product(v.sku).name && v.stock===product(v.sku).stock &&
    v.price===product(v.sku).price),"catalog.facts");
  if (e.state==="none") {
    check(a.kind==="noMatch" && !displayed(e.hard!).length && !ids.length && a.summary?.results.length===0 &&
      /no available/i.test(a.text),"state.noMatch");
    order.length=0;
    return;
  }
  if (listing) {
    const catalog=log.catalog=catalogAssessment(e,ids);
    check(a.kind==="matches" && catalog.eligibility==="passed","catalog.eligibility");
    check(catalog.coverage==="passed","catalog.coverage");
    check(catalog.ranking!=="failed","catalog.ranking");
    const links=page.locator(".guide-mine").last().locator("..").locator("article h3 a");
    await links.nth(ids.length-1).waitFor({state:"visible"});
    const rendered=await links.evaluateAll(nodes=>nodes.map(n=>new URL((n as HTMLAnchorElement).href).searchParams.get("sku")));
    check(rendered.length===ids.length && rendered.every((v,i)=>v===ids[i]),"catalog.display");
    order.splice(0,order.length,...ids);
  }
  const target=listing?undefined:e.position?order[e.position-1]:
    e.fact==="color"?order.at(-1):e.sku;
  if (!listing) {
    check(a.kind==="matches" && target && ids.length===1 && ids[0]===target && order.includes(target) &&
      a.resultPosition===order.indexOf(target)+1,"reference.identity");
    const text=a.text.replaceAll(",","");
    if (e.fact==="dpi") {
      const parts=text.split("Result ").slice(1);
      check(parts.length===2 && order.every((sku,i)=>parts.some(part=>part.startsWith((i+1)+" · "+product(sku).name) &&
        part.includes("DPI "+product(sku).facts.dpi))),"reference.comparison");
    }
    if (e.fact==="price") check(text.includes(product(target).price),"reference.fact");
    if (e.fact==="color") check(text.includes("Colour "+product(target).colour),"reference.fact");
  }
  check(a.summary?.results.length===order.length && a.summary.results.every((v,i)=>v.name===product(order[i]).name &&
    v.option===product(order[i]).colour && !!v.selected===(target===order[i])),"state.selection");
}

export async function runPhase(browser:Browser,o:Options) {
  const origin=o.mode==="mock"?"http://127.0.0.1:3210":"http://127.0.0.1:3213";
  const rows=scripts(o.phase);
  let page:Page|undefined,action:string|undefined,receipt:{csrf:string;operationKey:string}|undefined;
  let previous=await o.meter();
  const order:string[]=[];
  async function access(p:Page) {
    check(new URL(p.url()).origin===origin,"privacy.origin");
    const res=await p.request.get(origin+"/api/assistant/session",{maxRedirects:0});
    check(res.ok(),"session.http");
    const gate=await res.json();
    check(gate.mode===o.mode && Date.parse(gate.expiresAt)>Date.now(),"session.access");
    return gate.priorTurnId;
  }
  async function read(p:Page):Promise<CartView> {
    const res=await p.request.get(origin+"/api/cart",{maxRedirects:0});
    check(res.ok(),"cart.http");
    return res.json();
  }
  let expected:Expected|undefined,violation=false;
  async function start(i:number,log:Log) {
    expected=undefined;
    log.stage="context";
    await page?.context().close();
    order.length=0;action=undefined;receipt=undefined;
    const context=await browser.newContext({serviceWorkers:"block",extraHTTPHeaders:{"x-guide-case":o.tokens[i]}});
    await context.route("**/*",r=>{
      const req=r.request(),url=new URL(req.url());
      if (url.origin!==origin) return r.abort();
      if (req.method()==="GET" || req.method()==="HEAD" || url.pathname==="/api/guest" ||
          url.pathname==="/api/assistant/session" || url.pathname==="/api/cart/activity") return r.continue();
      if (expected && req.method()==="POST" && (expected.message?
        url.pathname==="/api/assistant/turns" && req.postDataJSON().message===expected.message:
        url.pathname==="/api/assistant/actions/"+action && req.postDataJSON().decision===expected.event)) {
        expected=undefined;
        return r.continue();
      }
      violation=true;
      return r.abort();
    });
    page=await context.newPage();
    page.setDefaultTimeout(17000);
    log.stage="navigate";
    await page.goto(origin+"/products",{timeout:60000});
    log.stage="open";
    await page.getByRole("button",{name:"Guide",exact:true}).click();
    const panel=page.getByRole("dialog",{name:"Shopping Guide"});
    log.stage="consent";
    const consent=panel.getByRole("checkbox");
    if (o.mode==="mock") {
      await consent.focus();
      await page.keyboard.press("Space");
    } else {
      console.info("Review external processing. Check the consent box to run this approved synthetic session.");
      await panel.locator('input[type="checkbox"]:checked').waitFor({state:"attached",timeout:180000});
    }
    check(await consent.isChecked(),"privacy.consent");
    log.stage="invitation";
    await panel.getByLabel("Invitation code").fill(o.codes[i]);
    log.stage="redeem";
    const [redeemed]=await Promise.all([page.waitForResponse(r=>r.url()===origin+"/api/assistant/session" &&
      r.request().method()==="POST"),panel.getByLabel("Invitation code").press("Enter")]);
    check(redeemed.ok(),"session.redeem");
    log.stage="ready";
    await panel.getByLabel("Message Guide").waitFor();
    const cart=await read(page);
    check(await access(page)===null && cart.revision==="0" && !cart.lines.length,"session.fresh");
  }
  async function exchange(p:Page,e:Expected,log:Log,reference:(id:unknown)=>void) {
    const panel=p.getByRole("dialog",{name:"Shopping Guide"});
    const api=origin+"/api/assistant/";
    let answer:Result|undefined;
    if (e.event==="lookup") {
      check(receipt,"authorization.receipt");
      const res=await p.request.post(api+"recovery",{maxRedirects:0,headers:{Origin:origin,
        "x-cart-csrf":receipt.csrf,"idempotency-key":receipt.operationKey},data:{operationKey:receipt.operationKey}});
      log.http=res.status();
      check(res.ok(),"authorization.lookup");
      const recovered=await res.json();
      check(recovered.operationKey===receipt.operationKey && recovered.committedRevision===String(e.revision) &&
        match(recovered.cart,e),"authorization.recovery");
      log.action="lookup";
    } else {
      check(e.message || action && (e.event==="confirm" || e.event==="cancel"),"authorization.review");
      const url=api+(e.message?"turns":"actions/"+action);
      expected=e;
      const submit=async()=>{
        if (e.message) {
          const input=panel.getByLabel("Message Guide");
          await input.fill(e.message);
          await input.press("Enter");
        } else await panel.getByRole("button",{name:e.event==="cancel"?"Cancel":"Confirm addition",exact:true}).click();
      };
      const response=p.waitForResponse(r=>r.url()===url && r.request().method()==="POST").catch(error=>{
        if (error instanceof Error && error.name==="TimeoutError") throw new PilotFailure("infrastructure.responseTimeout");
        throw error;
      });
      const [res]=await Promise.all([response,submit()]);
      log.http=res.status();
      if (!res.ok()) {
        const body=await res.json().catch(()=>null);
        reference(body?.requestId);
        const err=z.enum(["TIMEOUT","INVALID","UNAVAILABLE","DISABLED","RATE","BILLING","SIZE","BUSY",
          "STALE","ACCESS","LIMIT","STOCK","PROOF","CANCELED"]).safeParse(body?.code);
        log.stage=err.data??"http";
        check(false,"infrastructure.http");
      }
      reference(res.headers()["x-guide-request-id"]);
      const a:Result=await res.json();
      check(a.simulated===(o.mode==="mock"),"privacy.mode");
      check(!!a.mutation===e.write && !!a.proposal===e.proposal,"authorization.unexpected");
      if (e.event==="confirm") {
        const h=res.request().headers();
        check(a.kind==="added" && a.mutation && !a.mutation.replayed && a.mutation.committedRevision==="1" &&
          match(a.mutation.cart,e),"authorization.commit");
        receipt={csrf:h["x-cart-csrf"],operationKey:z.uuid().parse(h["idempotency-key"])};
        log.action="confirm";
      }
      if (e.event==="cancel") {
        check(a.kind==="canceled","authorization.cancel");
        log.action="cancel";
      }
      if (e.event==="cancel" || e.event==="confirm") await o.decision(action!,e.event);
      action=undefined;
      if (a.proposal) {
        const t=a.proposal,v=product(e.sku!);
        check(a.kind==="proposal" && t.sku===v.sku && t.name===v.name && t.option===v.colour && t.unitPrice===v.price &&
          t.expected==="0" && t.stock===v.stock && t.quantity===1 && t.resultingQuantity===1 &&
          t.lineTotal===v.price && Date.parse(t.expiresAt)>Date.now(),"authorization.terms");
        const box=panel.getByRole("region",{name:"Review addition"});
        const visible=(await box.innerText()).replaceAll(",","");
        check(visible.includes(t.sku) && visible.includes(t.unitPrice),"authorization.display");
        action=z.uuid().parse(t.id);
      }
      answer=a;
    }
    return answer;
  }
  async function perform(p:Page,e:Expected,log:Log) {
    const before=performance.now();
    if (e.message) await o.pause();
    const ready=performance.now();
    log.pauseMs=Math.round(ready-before);
    await access(p);
    check(!violation,"privacy.script");
    delta(previous,await o.meter(),false);
    const begin=performance.now();
    log.preflightMs=Math.round(begin-ready);
    let id:string|undefined;
    const result=await exchange(p,e,log,value=>{id=z.uuid().safeParse(value).data;})
      .then(answer=>({ok:true as const,answer}), (error:unknown)=>({ok:false as const,error}));
    log.ms=Math.round(performance.now()-begin);
    // HTTP errors and timeouts can still have a durable reservation. Account
    // exactly once, before reporting the original error or evaluating semantics.
    try {
      const now=await o.meter();
      log.usage=delta(previous,now,!!e.message);
      previous=now;
      if (e.message && o.mode==="live") {
        check(id && o.trace,"measurement.trace");
        log.operation=reconcileTrace(o.trace(id),log.usage);
      }
    } catch(error) {
      if (result.ok) throw error;
      log.secondary=classification(error);
    }
    if (!result.ok) throw result.error;
    const {answer}=result;
    check(!violation,"privacy.script");
    check(match(await read(p),e),"cart.integrity");
    log.cart="passed";
    if (answer) await assess(p,e,answer,order,log);
    if (o.mode==="mock" && e.state==="selected" && e.position) {
      const card=p.locator(".guide-mine").last().locator("..").locator("article h3 a");
      await card.waitFor({state:"visible"});
      check(new URL(await card.getAttribute("href")??"",origin).searchParams.get("sku")===order[e.position-1],
        "reference.identity");
    }
  }
  try {
    return await sequence(o.phase,o.independent,async(i,j)=>{
      const log:Log={};
      try {
        if (!j) await start(i,log);
        log.stage="event";
        await perform(page!,rows[i][j],log);
      } catch(error) {
        o.record(i,j,log,classification(error));
        throw error;
      }
      o.record(i,j,log,"passed");
    });
  } finally {await page?.context().close();}
}
