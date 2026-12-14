import type {Candidate,Context} from "./assistant";
import {formatPrice,labels} from "./discovery";
import {allChoices} from "./shopping-intent";
import {topicOf,type Topic} from "./guide-language";

export function forgetChoice(previous:Context):Context {
  const context={...previous};
  delete context.focus;
  delete context.family;
  delete context.inspected;
  delete context.previous;
  delete context.draft;
  return context;
}

// A named family is different from asking for the card at an explicit
// position. An ineligible sibling never participates in disambiguation.
export function familyOf(message:string,ctx:Context) {
  const words=" "+message.toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ";
  if (/\b(?:blue|black|white|red)\b/.test(words)) return;
  const named=ctx.terms?.filter(t=>{
    const name=t.name?.toLowerCase();
    if (!name) return false;
    const prefix=name.split(" ")[0];
    return words.includes(" "+name+" ") || (prefix.length>=3 && words.includes(" "+prefix+" "));
  })??[];
  if (named.length!==1) return;
  const term=named[0];
  if (term.product && ctx.alternatives?.some(v=>v.product===term.product)) return term.product;
}

export function selectedVariant(ctx:Context,family:string) {
  if (ctx.family || ctx.draft?.family) return;
  const sku=ctx.draft?.target??ctx.focus??ctx.inspected;
  return allChoices(ctx).find(t=>t.product===family && t.sku===sku)?.sku;
}

export function variantChoice(message:string,ctx:Context) {
  const family=ctx.draft?.family??ctx.family;
  if (!family) return;
  const choice=/^(?:(?:actually|make it|the|a|in|i prefer|i want|choose|select)[ ,]+)*(blue|red|black|white)(?: one| version| please)?[.!]?$/i.exec(message.trim());
  if (!choice) return;
  const eligible=allChoices(ctx).filter(t=>t.product===family && t.option===choice[1].toLowerCase());
  return eligible.length===1?eligible[0].sku:null;
}

export function questionField(text:string) {
  const words=text.toLowerCase().split(/[^a-z']+/);
  if (/^is (?:it|this|that) (?:black|blue|white|red)\??$/i.test(text)) return "color";
  return /^(how|what|does|do|has|is|can|tell)\b/i.test(text)?topicOf(words):undefined;
}

export function describeChoice(p:Candidate,position:number,option:string|undefined,field?:Topic,family?:string) {
  const price=formatPrice(BigInt(p.price.replace(".","")));
  const item="Result "+position+" · "+p.name+(option?" ("+option+")":"");
  const stock=p.stock+" in stock";
  if (!field) return item+" · "+price+" · "+stock+(family?
    ". This is the displayed option. Please choose a colour before adding this model.":
    ". You can ask about it or tell me a quantity to review.");
  if (field==="price") return item+" costs "+price+".";
  if (field==="stock") return item+" · "+stock+".";
  if (field==="unsupported") return item+" · I can’t verify that claim from the catalog.";
  const label=labels[field];
  const fact=p.facts.find(s=>s.startsWith(label+" "));
  if (!fact) return item+" · The catalog doesn’t list "+label.toLowerCase()+" for this item.";
  if (fact.endsWith(" unknown")) return item+" · "+fact+". The catalog has no verified value.";
  if (fact.endsWith(" inapplicable")) return item+" · "+fact+
    (field==="battery"?". Battery charging doesn’t apply to this wired model.":".");
  return item+" · "+fact+".";
}
