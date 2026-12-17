import {evidenceSchema} from "@/domain/guide-diagnostic";
import type {Interpretation} from "@/domain/guide-semantics";
import {eligible,product,records,subtotal,type Expected} from "./contract";
import type {Status} from "./measurement";

export const version="shopping-measurement-v4";
export class PilotFailure extends Error {
  constructor(readonly assertion:string) {super("Pilot assertion failed");}
}
export function check(ok:unknown,assertion:string):asserts ok {
  if (!ok) throw new PilotFailure(assertion);
}
const status=(ok:boolean):Status=>ok?"passed":"failed";
export function knownIds(ids:string[]) {
  check(ids.length<=5 && ids.every(id=>records.some(r=>r.sku===id)),"catalog.unknownSku");
  return ids;
}

// Public pilot metadata. A named choice is absolute, an ordinal binds to
// what was rendered and a subsequent question follows the observed focus.
export function contextual(e:Expected,order:string[],reference:"named"|"focus"|number,focus?:string):Expected {
  if (!e.sku) return e;
  const sku=reference==="named"?e.sku:reference==="focus"?focus:order[reference-1];
  check(sku && order.includes(sku),"reference.prerequisite");
  const cart={...e.cart};
  if (sku!==e.sku && Object.hasOwn(cart,e.sku)) {cart[sku]=cart[e.sku];delete cart[e.sku];}
  return {...e,order,sku,position:order.indexOf(sku)+1,cart,subtotalPaise:subtotal(cart)};
}

export function catalogAssessment(e:Expected,ids:string[]) {
  const allowed=e.hard?eligible(e.hard).map(v=>v.sku):[];
  const eligibility=!e.hard?"untested":!ids.length?"blocked":status(ids.every(id=>allowed.includes(id)));
  const coverage=status(ids.length===e.order.length && new Set(ids).size===ids.length && e.order.every(id=>ids.includes(id)));
  const preference=e.hard?.prefer;
  const ranking=preference && ids.length>1?status(ids.every((id,i)=>!i || product(id).facts.color!==preference ||
    product(ids[i-1]).facts.color===preference)):"untested";
  return {eligibility,coverage,ranking,exactOrder:status(JSON.stringify(ids)===JSON.stringify(e.order))};
}

// Only closed fields from the server projection are eligible for journaling.
// Model delta and effective state are scored independently of the exact hash.
export function assessMeaning(label:Interpretation,input:unknown,e:Expected) {
  const observed=evidenceSchema.safeParse(input).data;
  if (!observed) return {model:"untested",effective:"untested"} as const;
  const fields:Record<string,Status>={};
  const first=label.intent==="discover";
  fields.intent=status(label.intent===observed.intent || first && observed.intent==="refine");
  fields.unresolved=status(label.unresolved===observed.unresolved);
  fields.position=status(label.position===observed.position);
  // Keep the raw slot discrepancy even when it has no effect on this intent.
  fields.field=label.field || !observed.ignoredField?status(label.field===observed.field):"untested";
  fields.other=status(label.other===observed.other);
  fields.quantity=status(observed.quantity===(label.quantity===null?"absent":"provided"));
  fields.amount=status(observed.amount===(label.amount===null?"absent":"provided"));
  fields.attribute=status(observed.attribute===label.attribute);
  fields.relation=status(observed.relation===label.relation || label.position!==null && observed.relation==="current");
  fields.mention=status(!observed.hasMention || observed.reference?.mention==="ordinal" && !!label.position);
  fields.editCount=status(label.changes.length===observed.edits.length);
  for (const want of label.changes) {
    const got=observed.edits.find(x=>x.key===want.key);
    const money=want.key==="max" || want.key==="min";
    fields[want.key]=status(!!got && got.strength===want.strength &&
      (money?got.value!==null && Number(got.value)===Number(want.value):got.value===want.value));
    fields[want.key+"Operator"]=status(got?.op===want.op);
  }
  const normalized:Record<string,Status>={};
  const s=observed.effective,h=e.hard;
  if (label.unresolved) normalized.suspended=status(observed.outcome==="rejected");
  else if (s && h) {
    normalized.category=status(s.category===({keyboards:"keyboard",mice:"mouse",headphones:"headphones"})[h.category]);
    normalized.purpose=status(s.keywords.length===(h.purpose?1:0) && (!h.purpose || s.keywords.includes(h.purpose)));
    normalized.maximum=status(s.max!==null && Number(s.max)===(h.max??h.under));
    normalized.operator=status(s.maxInclusive===(h.max!==undefined));
    normalized.noExtra=status(!s.min && !s.conditions.length);
  }
  const r=observed.reference;
  const reference:Status=!e.sku || !["selected","interest","answer"].includes(e.state) || !r?"untested":
    status(r.outcome==="resolved" && !!r.position && e.order[r.position-1]===e.sku);
  return {observed,fields,normalized,reference,rawField:status(label.field===observed.field),
    model:status(!Object.values(fields).includes("failed")),
    effective:Object.keys(normalized).length?status(Object.values(normalized).every(x=>x==="passed")):"untested"};
}
export type Assessment=ReturnType<typeof assessMeaning>;
