import {isDeepStrictEqual} from "node:util";
import type {Context,GuideResult} from "@/domain/assistant";
import type {CartView} from "@/domain/cart";
import {eligible,product,records,type Expected} from "./contract";

export type Observation={
  reply?:GuideResult;error?:string;context?:Context;cart:CartView;tools:string[];
  grant?:{state:string;mode:string;sku:string;quantity:number};
  search?:Context["search"];receipts:number;recovered?:boolean;isolated:boolean;counts:number;generations:number;ms:number;
};
const names:Record<string,string>={
  color:"Colour",connections:"Connectivity",layout:"Layout",switches:"Switch type",arrowKeys:"Dedicated arrow keys",
  backlight:"Backlighting",weight:"Weight (g)",dpi:"DPI",buttons:"Programmable buttons",quietClicks:"Quiet switches",
  handedness:"Handedness",microphone:"Microphone",battery:"Battery life (h)",form:"Form factor",anc:"Noise cancellation",
};
function fact(sku:string,key:string) {
  const v=product(sku),x=v.facts[key];
  if (key==="price") return v.price;
  if (key==="stock") return v.stock+" in stock";
  return names[key]+" "+(Array.isArray(x)?[...x].sort().join(" / "):typeof x==="boolean"?(x?"yes":"no"):String(x));
}
const cents=(s:string)=>Number(s.replaceAll(",","").replace(".",""));
// Historical v1 defaults remain reproducible. Browser v5 requires the same
// transient count recovery without the obsolete second generation.
export function score(e:Expected,o:Observation,route:"v4"|"v5"="v4") {
  const a=o.reply,p=a?.proposal,ctx=o.context,lines=o.cart.lines;
  const ids=a?.products.map(x=>x.sku)??[],kind=a?.kind,focus=ctx?.focus;
  const text=a?.text.replaceAll(",","")??"";
  const passed:string[]=[],failed:string[]=[];
  if (o.error==="LIMIT") failed.push("infrastructure.rate");
  function check(label:string,value:unknown) {(value?passed:failed).push(label);}
  const same=isDeepStrictEqual;
  const actualCart=Object.fromEntries(lines.map(l=>[l.sku,l.quantity]));
  check("authorization.isolation",o.isolated);
  check("transaction.cart",same(e.cart,actualCart) && o.cart.count===Object.values(e.cart).reduce((n,q)=>n+q,0));
  check("transaction.once",String(e.revision)===o.cart.revision && e.revision===o.receipts);
  check("transaction.amount",o.cart.currency==="INR" && cents(o.cart.subtotal)===e.subtotalPaise &&
    lines.every(l=>records.some(v=>v.sku===l.sku && v.price===l.unitPrice && v.stock===l.stock &&
      l.included && v.stock>=l.quantity && cents(l.lineTotal)===v.paise*l.quantity)));
  check("authorization.write",e.write?e.authority==="manual" || (kind==="added" && a?.mutation && !a.mutation.replayed &&
    o.grant?.mode===e.authority && o.grant.state==="used" && o.grant.sku===e.sku && o.grant.quantity===e.quantity):
    !a?.mutation || (e.state==="recovered" && a.mutation.replayed));
  check("authorization.review",!!p===e.proposal);
  if (e.error) check(e.state==="failure"?"provider.failure":"authorization.rejection",o.error===e.error);
  else if (e.state!=="blocked") check("routing.completed",!o.error);
  if (e.event==="foreign") check("authorization.foreign",["ACCESS","PROOF","STALE"].includes(o.error??""));
  if (e.event==="retryCount") check("provider.retry",route==="v5"?o.counts===2 && o.generations===1:o.counts===3 && o.generations===2);
  if (e.event==="expireReview") check("authorization.expiry",o.grant?.state==="expired");
  if (e.state==="canceled") check("authorization.cancel",e.event==="cancel"?
    kind==="canceled" && o.grant?.state==="canceled":kind==="clarify" && /cancel|unchanged/i.test(text) && !ctx?.draft);
  if (e.state==="reset") check("context.reset",!ctx);
  if (e.state==="recovered") check("transaction.recovery",o.recovered);
  if (e.state==="cart") check("catalog.cart",kind==="cart" && (lines.length?
    text.includes(o.cart.subtotal) && lines.every(l=>text.includes(l.sku+" × "+l.quantity)):/empty/i.test(text)));
  if (e.state==="list" || e.state==="none") {
    check("language.search",o.tools.includes("search_products"));
    if (o.search && e.hard) {
      const bound=e.hard.max??e.hard.under;
      check("constraint.arguments",o.search.category===({keyboards:"keyboard",mice:"mouse",headphones:"headphones"}[e.hard.category])
        && (bound===undefined || (Number(o.search.max)===bound && o.search.maxInclusive===(e.hard.max!==undefined))));
    }
    check("catalog.results",kind===(e.state==="none"?"noMatch":"matches") && same(ids,e.order));
    check("context.order",same(ctx?.refs,e.order) && !focus && !ctx?.draft);
    if (e.state==="none") check("rendering.conflict",/no available|no match/i.test(text) && text.includes("?"));
  }
  if (e.hard) {
    const allowed=eligible(e.hard).map(v=>v.sku);
    check("constraint.eligible",[...ids,...p?[p.sku]:[]].every(id=>allowed.includes(id)));
  }
  if (e.state==="clarify") check("routing.clarify",kind==="clarify" && !p && ids.length===0 && !ctx?.draft && !focus);
  if (e.state==="quantity" || e.state==="target") {
    check("routing."+e.state,kind==="clarify" && !p && (e.state==="quantity"?
      ctx?.draft?.target===e.sku && ctx?.draft?.quantity===null && /how many|quantity/i.test(text):
      ctx?.draft?.quantity===e.quantity && !ctx?.draft?.target && /which|choose|variant/i.test(text)));
  }
  if (["selected","interest","answer"].includes(e.state)) {
    const pos=e.position??e.order.indexOf(e.sku!)+1;
    check("reference.identity",ids.length===1 && ids[0]===e.sku && a?.resultPosition===pos);
    if (ids.length) check("reference.noSubstitution",ids.length===1 && ids[0]===e.sku);
    check("context.focus",focus===e.sku && !ctx?.draft && same(ctx?.refs,e.order) && ctx?.refs[pos-1]===e.sku);
    check("routing.selection",!o.tools.includes("fragment") && !o.tools.includes("propose_add"));
    if (e.fact) check("rendering.answer",text.includes(fact(e.sku!,e.fact)));
  }
  if (e.proposal) {
    const v=product(e.sku!),q=e.quantity!,n=(e.cart[v.sku]??0)+q;
    check("reference.proposal",p?.sku===v.sku && p.quantity===q && p.name===v.name && p.option===v.colour);
    check("authorization.terms",p && p.unitPrice===v.price && p.stock===v.stock && n<=v.stock &&
      p.resultingQuantity===n && cents(p.lineTotal)===n*v.paise && p.expected===String(e.revision) &&
      o.grant?.state==="pending" && o.grant.sku===e.sku && o.grant.quantity===q && o.grant.mode==="confirmed");
  }
  if (a?.products.length) {
    check("rendering.facts",a.products.every(item=>{
      const v=records.find(v=>v.sku===item.sku);
      return v && v.stock>0 && item.stock===v.stock && item.name===v.name && v.price===item.price && item.category===v.category &&
        item.facts.every(value=>Object.keys(v.facts).some(key=>fact(v.sku,key)===value));
    }));
  }
  if (e.state==="expired" && e.event==="expireList") check("context.deadline",ctx?.resultsUntil===1);
  if (e.state==="cart") check("routing.tool",o.tools.includes("read_cart"));
  if (e.state==="added") check("transaction.committed",a?.mutation?.cart.subtotal===o.cart.subtotal &&
    a.mutation.committedRevision===o.cart.revision);
  if (e.state==="answer" && e.sku) check("rendering.amount",!text.includes("₹") ||
    [...text.matchAll(/₹([0-9.]+?\.\d\d)/g)].every(match=>match[1]===product(e.sku!).price));
  if (a?.products.length && !["list","interest","selected","answer"].includes(e.state)) check("routing.unexpectedCards",false);
  return {expected:e,actual:{kind,error:o.error,ids,focus,search:o.search,position:a?.resultPosition,order:ctx?.refs,
    draft:ctx?.draft && {sku:ctx.draft.target,quantity:ctx.draft.quantity},grant:o.grant,
    proposal:p && {sku:p.sku,quantity:p.quantity,price:p.unitPrice,total:p.lineTotal},
    cart:actualCart,revision:o.cart.revision,subtotal:o.cart.subtotal,receipts:o.receipts,tools:o.tools,
    ms:o.ms,counts:o.counts,generations:o.generations,fixtureTokens:{input:o.generations*100,output:o.generations*10},actualMicroINR:0},
    passed,failed};
}
