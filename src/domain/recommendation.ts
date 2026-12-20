import type {Candidate,Condition,GuideResult,Preferences,Search} from "./assistant";
import {paise} from "./catalog";
import {formatPrice,labels} from "./discovery";
import {expertise} from "./guide-expertise";

export type Specification={
  id:string;code:string;unit:string|null;state:"known"|"unknown"|"inapplicable";
  value:string|number|boolean|string[]|null;
};
type Check={requirement:Condition;label:string;fact?:Specification;status:"match"|"miss"|"unknown"|"inapplicable"};
export type Verified=Candidate & {evidence:{
  specs:Record<string,Specification|undefined>;checks:Check[];uses:string[];
}};
type Direction=Preferences["directions"][number];

export function card(item:Verified):Candidate {
  const {evidence,...presentation}=item;
  void evidence;
  return presentation;
}
export function factText(item:Verified,code:string) {
  const f=item.evidence.specs[code];
  if (!f) return;
  if (f.state!=="known") return f.state;
  if (typeof f.value==="boolean") return f.value?"yes":"no";
  return Array.isArray(f.value)?f.value.join(" / "):String(f.value);
}
export function numeric(item:Verified,key:string) {
  const f=item.evidence.specs[key];
  return f?.state==="known" && typeof f.value==="number"?f.value:undefined;
}
function compare(a:Verified,b:Verified,key:Direction) {
  if (key==="price") return Number(paise(a.price)-paise(b.price));
  const rule=expertise[key];
  const x=numeric(a,rule.attribute),y=numeric(b,rule.attribute);
  if (x===undefined || y===undefined) return Number(x===undefined)-Number(y===undefined);
  return rule.direction==="lower"?x-y:y-x;
}
function useCount(p:Verified,s:Search) {
  return s.keywords.filter(k=>p.evidence.uses.includes(k)).length;
}

// A1: no aggregate quality scores. An unverified preference never earns a hit.
// A requested priority compares actual values before ordinary preferences.
export function ranking(s:Search,p?:Preferences) {
  return (a:Verified,b:Verified)=>{
    for (const key of p?.priorities??[]) {
      const diff=compare(a,b,key);
      if (diff) return diff;
    }
    const missed=a.unmet.length-b.unmet.length;
    if (missed) return missed;
    for (const key of p?.directions??[]) {
      const diff=compare(a,b,key);
      if (diff) return diff;
    }
    return (p?useCount(b,s)-useCount(a,s):0) || compare(a,b,"price") || a.sku.localeCompare(b.sku,"en");
  };
}

function units(key:Direction,n:number) {
  return key==="weight"?n+" g":key==="battery"?n+" h":n+" programmable buttons";
}
export function difference(a:Verified,b:Verified,key:Direction) {
  if (key==="price") return;
  const x=numeric(a,key),y=numeric(b,key);
  if (x===undefined || y===undefined || x===y) return;
  const best=compare(a,b,key)<0?a:b;
  const delta=units(key,Math.abs(x-y));
  return {best,detail:best.name+(key==="weight"?" is "+delta+" lighter":
    key==="battery"?" lists "+delta+" longer battery life":" has "+Math.abs(x-y)+" more programmable button"+(Math.abs(x-y)===1?"":"s"))};
}
export function valueComparison(a:Verified,b:Verified,p?:Preferences) {
  const [low,high]=compare(a,b,"price")<=0?[a,b]:[b,a];
  const saving=paise(high.price)-paise(low.price);
  if (!saving) return "Both cost the same.";
  const changes=([...new Set<Direction>([...p?.priorities??[],...p?.directions??[],"weight","buttons","battery"])])
    .map(k=>difference(a,b,k)).filter(d=>d!==undefined);
  const priority=p?.priorities[0]??p?.directions[0];
  const advantage=priority && difference(low,high,priority)?.best===high;
  const extra=high.evidence.checks.find(c=>c.status==="match" && c.requirement.strength==="preferred" &&
    low.evidence.checks.some(x=>x.label===c.label && x.status==="miss"));
  const facts=changes.slice(0,2).map(d=>d.detail+". ").join("");
  const benefit=priority==="price"?undefined:advantage?"your preference for "+(priority==="weight"?"lower weight":
    priority==="buttons"?"more buttons":"longer battery life"):extra?.label;
  return low.name+" costs less by "+formatPrice(saving)+". A higher price alone doesn’t establish better quality. "+facts+
    (benefit?"Consider "+high.name+" only if "+benefit+" justifies that difference.":
      "If both cover your needs, keep the savings.");
}

export function explain(items:Verified[],s:Search,p?:Preferences,anchor?:Verified):GuideResult["advice"] {
  const [top,next]=items;
  if (!top) return;
  const {checks,uses,specs}=top.evidence;
  const purpose=s.keywords.find(k=>uses.includes(k));
  const hit=checks.find(c=>c.status==="match" && c.requirement.strength==="preferred")??checks.find(c=>c.status==="match");
  const miss=checks.find(c=>c.status!=="match");
  const priority=p?.priorities[0]??p?.directions[0];
  const key=priority && priority!=="price"?priority:undefined;
  const n=key && numeric(top,key);
  const basis=key && n!==undefined?units(key,n)+(key==="weight"?" for your lighter-weight preference":
    key==="battery"?" of listed battery life":""):hit?"matches "+hit.label:
    next && compare(top,next,"price")<0?"costs less than "+next.name:
    s.max?"within your price limit":"available in this variant";
  const reason=top.name+(purpose?" is listed for "+purpose:"")+" · "+basis+".";
  let tradeoff=miss?miss.status==="miss"?"Doesn’t meet your preference for "+miss.label+".":
    (labels[miss.requirement.code]??miss.requirement.code)+" is "+miss.status+".":
    key && n===undefined?(labels[key]??key)+" is "+(specs[key]?.state??"unknown")+".":undefined;
  if (anchor) {
    const lost=anchor.connections?.find(v=>!top.connections?.includes(v));
    const delta=difference(top,anchor,"weight")??difference(top,anchor,"battery")??difference(top,anchor,"buttons");
    const contrast=lost?lost+" is "+(specs.connections?.state==="known"?"not listed":"unverified")+" for "+top.name+".":
      delta?delta.detail+".":undefined;
    tradeoff=[tradeoff,contrast].filter(Boolean).join(" ") || undefined;
  } else if (!tradeoff && next && compare(top,next,"price")>0) {
    tradeoff=next.name+" also meets the requirements and saves "+formatPrice(paise(top.price)-paise(next.price))+".";
  }
  return {sku:top.sku,reason,...tradeoff?{tradeoff}:{}};
}
