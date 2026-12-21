import {z} from "zod";
import type {Context,Recommendation} from "./assistant";
import type {Interpretation} from "./guide-semantics";
import {supportedRelation} from "./guide-language";
import {completeRank,normalizeRanks,positions,rankNumber} from "./display-position";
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
const tokenize=(s:string)=>normalizeRanks(s).split(/[^a-z0-9]+/).filter(Boolean);
const contains=(text:string,value:string)=>(" "+text.replace(/[^a-z0-9]+/g," ")+" ")
  .includes(" "+value.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ");
const named=(t:Recommendation,s:string)=>t.name?.toLowerCase()===s || t.name?.toLowerCase().startsWith(s+" ");
const attributes=[...colours,"wireless","wired","bluetooth"];

// Supplementary labels cannot supply a target. Only a verified rank can
// make a generic selection noun irrelevant or corroborate a redundant SKU.
function corroboratesRank(literal:string,rank:number,card:Recommendation) {
  if (literal===card.sku.toLowerCase()) return true;
  const descriptor=/^(?:(my|the) )?(choice|selection|pick|preference)$/;
  if (descriptor.test(literal)) return true;
  return completeRank(literal.replace(/ (choice|selection|pick|preference)$/,""))===rank;
}

// A fact question can still describe a pair. Only change the read path when
// the shopper supplies a comparative cue. Preserve the original diagnostic.
export function comparisonRequest(m:Interpretation,text:string):Interpretation {
  const comparative=/\b(compare|versus|vs|difference|differ|lighter|heavier|higher|lower)\b/i.test(text);
  if (m.intent!=="compare" && !(m.intent==="question" && comparative)) return m;
  const facts=([["dpi",/\bdpi\b/i],["weight",/\b(weights?|lighter|heavier)\b/i],
    ["price",/\b(prices?|costs?)\b/i]] as const).filter(([,pattern])=>pattern.test(text));
  if (facts.length>1 || facts.length===1 && m.field && facts[0][0]!==m.field)
    return {...m,unresolved:true};
  return {...m,intent:"compare",field:facts[0]?.[0]??m.field};
}

// Resolve the shopper's two operands before consulting either model rank.
// Multiple cues describing one operand must identify the same visible card.
function comparisonPair(c:Context,m:Interpretation,lower:string) {
  const rows=c.terms??[];
  if (rows.length<2 || m.amount!==null || m.relation==="near" ||
      /\b(add|buy|purchase|sixth|seventh|eighth|ninth|tenth|except|instead)\b/.test(lower)) return;
  // A leading pair is a range in the display, not a single rank. Do not
  // expand a qualified subset ("first two wireless ...") or extra targets.
  const leading=/^compare (?:the )?first two(?: (mice|keyboards|headphones|options|results|items|products))?(?: (?:on|by|for) (?:weights?|dpi|prices?))?[.!?]?$/.exec(lower);
  if (leading && ["mice","keyboards","headphones"].includes(leading[1]) &&
      rows.slice(0,2).some(r=>r.category!==leading[1])) return;
  const parts=leading?["first","second"]:lower.split(/\b(?:and|versus|vs|with|against|to)\b/);
  const pair:number[]=[];
  const relations=new Set<string>(),attrs=new Set<string>();
  const matching=(fn:(r:Recommendation)=>boolean)=>rows.flatMap((r,i)=>fn(r)?[i+1]:[]);
  let numbered=false;
  for (const part of parts) {
    let narrative=part;
    const cues:number[][]=[];
    for (const code of part.match(/\b(?:kb|hp|ms)-[a-z0-9-]+\b/g)??[]) {
      cues.push(matching(r=>r.sku.toLowerCase()===code));
      narrative=narrative.replace(code," ");
    }
    for (const row of rows) {
      if (!row.name || !contains(narrative,row.name)) continue;
      cues.push(matching(r=>r.name===row.name));
      narrative=narrative.replaceAll(row.name.toLowerCase()," ");
    }
    const words=tokenize(narrative);
    if (numbered && rankNumber("number",words[0])!==undefined) words.unshift("number");
    numbered=words.some(w=>["number","option","result","item"].includes(w));
    for (const rank of positions(words)) cues.push([rank]);
    if (words.some((w,i)=>/^\d+$/.test(w) && rankNumber(words[i-1],w)===undefined)) return;
    for (const word of words) {
      if (attributes.includes(word)) {
        attrs.add(word);
        if (!(m.field==="connections" && !colours.some(v=>v===word))) cues.push(matching(r=>matchesAttribute(r,word)));
      }
      if (word==="last") {relations.add("last");cues.push([rows.length]);}
      if (["previous","current","selected","inspected"].includes(word) || word==="it" && parts.length>1) {
        relations.add(word==="previous"?"previous":"current");
        const target=word==="previous"?c.previous:word==="inspected"?c.inspected:c.focus??c.inspected;
        cues.push(matching(r=>r.sku===target));
      }
      if (["cheapest","cheaper","priciest","expensive"].includes(word)) {
        const low=word.startsWith("cheap") || word==="expensive" && words.includes("less");
        relations.add(low?"lowest":"highest");
        const price=(low?Math.min:Math.max)(...rows.map(r=>Number(r.price)));
        cues.push(matching(r=>Number(r.price)===price));
      }
    }
    if (!cues.length) continue;
    const candidates=cues[0].filter(i=>rows[i-1] && cues.every(group=>group.includes(i)));
    if (candidates.length!==1) return;
    pair.push(candidates[0]);
  }
  if (!pair.length && rows.length===2 &&
      /\b(both|these|those|they|them|their|pair|two)\b|\bwhich\b.*\b(lighter|heavier|higher|lower|better)\b/.test(lower))
    pair.push(1,2);
  if (pair.length===1 && rows.length===2 && relations.has("highest") && /\b(better|worth|premium)\b/.test(lower))
    pair.push(3-pair[0]);
  const [a,b]=pair;
  if (pair.length!==2 || a===b || rows[a-1].sku===rows[b-1].sku ||
      (rows[a-1].product && rows[a-1].product===rows[b-1].product) ||
      m.position && m.other===m.position || [m.position,m.other].some(v=>v!==null && !pair.includes(v)) ||
      m.attribute && !attrs.has(m.attribute) ||
      m.relation && m.relation!=="current" && !relations.has(m.relation)) return;
  return {a,b};
}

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
  // Purchase interest needs clarification if the interpreter only supplied a selection.
  if (["select","interest","correct_selection"].includes(m.intent) &&
      /\b(?:take|add|buy|purchase|order)\b/.test(narrative)) return result("unsupported");
  if (rows.length!==c.refs.length || rows.some((r,i)=>r.sku!==c.refs[i])) return result("snapshot");
  if (/\b(no|not|never|except|unless|or|instead of|neither|don't|don’t|avoid)\b/i.test(text)) return result("negated");
  if (!action && m.quantity!==null) return result("quantity");
  if (m.amount!==null && m.relation!=="near") return result("amount");
  if (m.other && m.intent!=="compare") return result("secondary");
  if (m.intent==="question" && !m.field) return result("missing");
  const ranks=[...new Set(positions(words))];
  // A1–A2. Derive the target from the shopper alone. Neither a model SKU
  // nor a rank annotation can introduce a new target or affect an action.
  const ranked=ranks.length===1 && ["select","interest","inspect","question","correct_selection"].includes(m.intent)
    ?rows[ranks[0]-1]:undefined;
  if (mention==="unquoted") {
    if (!ranked || !corroboratesRank(literal,ranks[0],ranked))
      return result("unsupported");
    normalized=true;
  }
  const names=all.filter(t=>t.name && contains(lower,t.name));
  const codes=all.filter(t=>contains(lower,t.sku));
  if (codesInText.some(s=>s!==literal && !codes.some(t=>t.sku.toLowerCase()===s))) return result("conflict");
  const attrWords=words.filter(w=>attributes.includes(w));
  const queryAttribute=(a:string)=>m.intent==="question" &&
    (m.field==="connections" && ["wireless","wired","bluetooth"].includes(a) ||
      m.field==="color" && colours.some(x=>x===a));
  const selectors=[...new Set(attrWords.filter(a=>!queryAttribute(a)))];
  if (m.intent==="compare") {
    if (mention==="unknown" && !/^(both|these|those|them|they|(?:these|those) two)$/.test(literal))
      return result("unsupported");
    const pair=comparisonPair(c,m,lower);
    if (!pair) return result("comparison");
    const {a,b}=pair;
    normalized=m.position!==a || m.other!==b || !!(m.mention || m.attribute || m.relation);
    return result("unique",rows[a-1].sku,rows[b-1].sku);
  }
  if (ranks.length>1 || ranks.length && m.position && m.position!==ranks[0]) return result("conflict");
  const rank=ranks[0];
  if (rank!==undefined && (!rank || !rows[rank-1])) return result("range");
  const relation=supportedRelation(words);
  if (relation==="previous" && m.relation==="current") return result("relation");
  if (m.relation && m.relation!=="current" && m.relation!==relation) {
    // A model-only history label cannot displace an explicit display rank.
    // A real competing previous target or shopper relation still conflicts.
    if (!ranked || relation || m.relation!=="previous" || c.previous && c.previous!==ranked.sku)
      return result("relation");
    normalized=true;
  }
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
