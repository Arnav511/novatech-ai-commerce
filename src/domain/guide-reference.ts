import {z} from "zod";
import type {Context,Recommendation} from "./assistant";
import type {Interpretation} from "./guide-semantics";
import {positions,supportedRelation} from "./guide-language";
import {matchesAttribute} from "./guide-selection";
import {allChoices,colours} from "./shopping-intent";

export const referenceTrace=z.strictObject({
  mention:z.enum(["absent","sku","name","ordinal","relative","attribute","unknown","unquoted"]),
  outcome:z.enum(["resolved","clarify","family","lookup","stale"]),
  reason:z.enum(["unique","multiple","conflict","missing","unsupported","range","negated","unresolved",
    "snapshot","quantity","secondary","amount","attribute","relation","literal","comparison","variant"]),
  normalized:z.boolean(),position:z.int().min(1).max(5).nullable(),
});
type Trace=z.infer<typeof referenceTrace>;
type Resolution={trace:Trace;sku?:string;other?:string;family?:string};
const tokenize=(s:string)=>s.toLowerCase().replace(/\brunner[- ]up\b/g,"second")
  .replace(/\b(\d+)(?:st|nd|rd|th)\b|#(\d+)/g,(_,n,k)=>"number "+(n??k)).split(/[^a-z0-9]+/).filter(Boolean);
const contains=(text:string,value:string)=>(" "+text.replace(/[^a-z0-9]+/g," ")+" ")
  .includes(" "+value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ");
const named=(t:Recommendation,s:string)=>t.name?.toLowerCase()===s || t.name?.toLowerCase().startsWith(s+" ");
const attributes=[...colours,"wireless","wired","bluetooth"];

// A1–A4. Intersect independently grounded cues on the immutable displayed
// snapshot. A sibling may be named explicitly but never acquires a rank.
export function resolveReference(c:Context,m:Interpretation,text:string):Resolution {
  const rows=c.terms??[],all=allChoices(c),lower=text.toLowerCase();
  // A colour in a SKU and a number in a model name aren't independent cues.
  const codesInText=lower.match(/\b(?:kb|hp|ms)-[a-z0-9-]+\b/g)??[];
  const narrative=all.reduce((s,t)=>t.name?s.replaceAll(t.name.toLowerCase()," "):s,
    lower.replace(/\b(?:kb|hp|ms)-[a-z0-9-]+\b/g," "));
  const words=tokenize(narrative);
  const literal=m.mention?.trim().toLowerCase()??"";
  const literalWords=tokenize(literal);
  const mention:Trace["mention"]=!m.mention?"absent":!literal || !contains(lower,literal)?"unquoted":
    all.some(t=>t.sku.toLowerCase()===literal)?"sku":all.some(t=>named(t,literal))?"name":
    positions(literalWords).length?"ordinal":supportedRelation(literalWords)?"relative":
    attributes.includes(literal)?"attribute":"unknown";
  const action=["add","quantity","variant","correct"].includes(m.intent);
  const fieldUsed=m.intent==="question" || m.intent==="compare";
  let normalized=!!m.field && !fieldUsed && m.intent!=="inspect";
  function result(reason:Trace["reason"],sku?:string,other?:string,family?:string):Resolution {
    const rank=sku?c.refs.indexOf(sku)+1:0;
    return {sku,other,family,trace:{mention,reason,normalized,position:rank||null,
      outcome:reason==="snapshot"?"stale":reason==="literal"?"lookup":family?"family":sku?"resolved":"clarify"}};
  }
  if (c.unresolved || m.unresolved || m.changes.length || m.intent==="ambiguous") return result("unresolved");
  if (rows.length!==c.refs.length || rows.some((r,i)=>r.sku!==c.refs[i])) return result("snapshot");
  if (/\b(no|not|never|except|unless|or|instead of|neither|don't|don’t|avoid)\b/i.test(text)) return result("negated");
  if (!action && m.quantity!==null) return result("quantity");
  if (m.amount!==null && m.relation!=="near") return result("amount");
  if (m.other && m.intent!=="compare") return result("secondary");
  if (fieldUsed && !m.field) return result("missing");
  if (mention==="unquoted") return result("unsupported");

  const ranks=[...new Set(positions(words))];
  const names=all.filter(t=>t.name && contains(lower,t.name));
  const codes=all.filter(t=>contains(lower,t.sku));
  if (codesInText.some(s=>s!==literal && !codes.some(t=>t.sku.toLowerCase()===s))) return result("conflict");
  const attrWords=words.filter(w=>attributes.includes(w));
  const queryAttribute=(a:string)=>m.intent==="question" &&
    (m.field==="connections" && ["wireless","wired","bluetooth"].includes(a) ||
      m.field==="color" && colours.some(x=>x===a));
  const selectors=[...new Set(attrWords.filter(a=>!queryAttribute(a)))];
  if (m.intent==="compare") {
    const a=m.position,b=m.other;
    if (!a || !b || a===b || !rows[a-1] || !rows[b-1] || m.quantity || m.attribute || m.relation || m.mention)
      return result("comparison");
    const pair=[a,b].sort();
    const both=rows.length===2 && /\b(both|two|pair)\b/i.test(text);
    const listed=[...new Set([...names,...codes].map(t=>c.refs.indexOf(t.sku)+1))];
    if (![ranks,listed].every(set=>!set.length || set.length===2 && set.sort().every((x,i)=>x===pair[i])) ||
        !ranks.length && !listed.length && !both) return result("comparison");
    return result("unique",rows[a-1].sku,rows[b-1].sku);
  }
  if (ranks.length>1 || ranks.length && m.position && m.position!==ranks[0]) return result("conflict");
  const rank=ranks[0];
  if (rank!==undefined && (!rank || !rows[rank-1])) return result("range");
  const relation=supportedRelation(words);
  if (relation==="previous" && m.relation==="current") return result("relation");
  if (m.relation && m.relation!=="current" && m.relation!==relation) return result("relation");
  if (m.attribute && !attrWords.includes(m.attribute)) return result("attribute");
  if (m.attribute && queryAttribute(m.attribute)) normalized=true;
  if (mention==="unknown") {
    // Only an isolated, verbatim name may request a constrained catalog lookup.
    if (rank || relation || m.position || m.relation || names.length || codes.length || selectors.length ||
        !lower.includes(literal) || !/[a-z0-9]/.test(literal))
      return result("unsupported");
    return result("literal");
  }
  if (mention==="ordinal" || mention==="relative" || mention==="attribute") {
    if (action || mention==="ordinal" && !rank || mention==="relative" && !relation) return result("unsupported");
    normalized=true;
  }
  if (rank && !m.position || m.relation==="current" && rank || relation && !m.relation ||
      selectors.length && !m.attribute) normalized=true;
  const explicit=names.length || codes.length || mention==="name" || mention==="sku";
  const focus=c.focus??c.inspected??c.draft?.target;
  let choices=rank?[rows[rank-1]]:explicit?all:rows;
  if (relation==="previous") choices=(rank?choices:all).filter(t=>t.sku===c.previous);
  else if (relation==="last") choices=choices.filter(t=>t.sku===rows.at(-1)?.sku);
  else if (relation==="lowest" || relation==="highest") {
    const extreme=(relation==="lowest"?Math.min:Math.max)(...rows.map(t=>Number(t.price)));
    choices=choices.filter(t=>Number(t.price)===extreme);
  } else if (relation==="near") {
    if (!m.amount || !tokenize(lower.replaceAll(",","")).includes(String(m.amount))) return result("amount");
    const scale=10**(String(m.amount).match(/0+$/)?.[0].length??0);
    choices=choices.filter(t=>Math.round(Number(t.price)/scale)*scale===m.amount);
  } else if (!rank && !explicit && !selectors.length) {
    if (m.position) return result("missing");
    const current=words.includes("inspected")?c.inspected:focus;
    if (current && (action || fieldUsed || words.some(w=>["it","that","this","its","current","selected","inspected"].includes(w))))
      choices=all.filter(t=>t.sku===current);
    else if (rows.length!==1 || !words.some(w=>["it","that","this","its"].includes(w))) return result("missing");
  } else if (!rank && !explicit && c.draft?.family) choices=all.filter(t=>t.product===c.draft?.family);

  if (codes.length>1 || new Set(names.map(t=>t.name)).size>1) return result("conflict");
  if (!relation && words.includes("inspected")) choices=choices.filter(t=>t.sku===c.inspected);
  if (!relation && words.includes("current")) choices=choices.filter(t=>t.sku===focus);
  if (codes.length) choices=choices.filter(t=>codes.includes(t));
  if (names.length) choices=choices.filter(t=>names.includes(t));
  if (mention==="sku") choices=choices.filter(t=>t.sku.toLowerCase()===literal);
  if (mention==="name") choices=choices.filter(t=>named(t,literal));
  for (const attr of selectors) choices=choices.filter(t=>matchesAttribute(t,attr));
  if (choices.length===1) {
    if (m.position && choices[0].sku!==c.refs[m.position-1]) return result("conflict");
    return result("unique",choices[0].sku);
  }
  const family=choices[0]?.product;
  if (!m.position && !selectors.length && explicit && family && choices.every(t=>t.product===family)) {
    const card=rows.find(t=>t.product===family);
    if (card) return result("variant",card.sku,undefined,family);
  }
  return result(choices.length?"multiple":"conflict");
}
