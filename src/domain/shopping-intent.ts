import {z} from "zod";
import {invalid,type Context,type Recommendation} from "./assistant";

// Only the latest bounded shopping fragment goes to the extractor. Product
// names become result positions. Never forward arbitrary text or identifiers.
const ordinals=["first","second","third","fourth","fifth"];
export const colours=["black","blue","white","red"] as const;
const counts=["zero","one","two","three","four","five","six","seven","eight","nine","ten",
  "eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"];
export const shoppingWords=new Set([...counts,...ordinals,...colours,...(
  "i me my we would could can you please like want need take prefer add put place pop include get review "+
  "cart basket in into to for a an the of on and this that these those it them one ones option options "+
  "result item product variant colour color version units unit pieces piece copies copy quantity total "+
  "keyboard keyboards mouse mice headphones only just exactly single couple pair actually instead make "+
  "change switch meant other another cheaper cheapest less least expensive lower lowest priced price "+
  "recommended suggested showed picked earlier recently last most go with pick choose select thanks thank "+
  "na pls yes now there your do lets let us how about id ok okay simply really going grab have toss drop enough fine is will be sounds good").split(" ")]);
const shopping=/\b(add|put|place|pop|include|take|want|like|review|cart|basket|get|grab|toss|drop)\b/;
const unsafe=/["“”‘’`\n\r]|\b(if|unless|when|provided|maybe|don't|dont|not|never|no|without|remove|replace|clear|delete|order|buy|checkout|pay|purchase|or|both|each|all|also|and|plus|except|ignore|said|set)\b/i;
export function cancels(message:string) {
  return /^(?:no[ ,]*)?(?:never\s*mind|cancel(?: that| it| the addition)?|forget (?:it|that)|stop|not (?:that|this)(?: one)?|don['’]?t add (?:it|that)|no)[.!]?$/i.test(message.trim());
}

export const fragmentSchema=z.strictObject({
  kind:z.enum(["add","unclear","cancel"]),
  quantity:z.int().min(1).max(999).nullable(),
  position:z.int().min(1).max(5).nullable(),
  colour:z.enum(colours).nullable(),
  relative:z.enum(["cheapest","other"]).nullable(),
});
export type Fragment=z.infer<typeof fragmentSchema>;
export type Frame={

  words:string[];
  results:{position:number;colour:string|null}[];
  pending:{position:number|null;quantity:number|null}|null;
};

export function shoppingFrame(message:string,context:Context):Frame|undefined {
  const terms=context.terms??[];
  if (!terms.length || unsafe.test(message)) return;
  let text=message.trim().toLowerCase().replace(/[.!?]$/,"").replace(/i'd/g,"id");
  for (const [index,t] of terms.entries()) {
    if (t.name) text=text.replaceAll(t.name.toLowerCase(),ordinals[index]);
  }
  const words=text.split(/[\s,]+/).filter(Boolean);
  if (!words.length || words.length>32 || words.some(w=>!shoppingWords.has(w) && !/^[1-9]\d{0,2}$/.test(w))) return;
  // The fragment schema cannot express a last/numbered card or a maximum.
  // Route those through the full reference contract before extracting a count.
  if (words.includes("last") || words.includes("expensive") && !words.some(w=>w==="less" || w==="least") ||
      words.some((w,i)=>rankNumber(words[i-1],w)!==undefined)) return;
  const category=words.find(w=>/^(keyboards?|mouse|mice|headphones)$/.test(w));
  if (category) {
    const group=category.startsWith("keyboard")?"keyboard":category==="headphones"?"headphones":"mouse";
    if (group!==context.search.category) return;
  }
  if (!context.draft && (!shopping.test(text) || /^i like\b/.test(text))) return;
  const focused=allChoices(context).find(t=>t.sku===context.draft?.target);
  const position=focused?terms.findIndex(t=>t.product===focused.product)+1:0;
  return {words,results:terms.map((t,i)=>({position:i+1,colour:t.option??null})),
    pending:context.draft?{position:position||null,quantity:context.draft.quantity}:null};
}

export function rankNumber(before:string,word:string) {
  if (!/^(?:number|option|result|item)$/.test(before)) return;
  if (/^\d+$/.test(word)) return Number(word);
  if (counts.includes(word)) return counts.indexOf(word);
}

// Corroborate explicit values independently. In “the blue one”, one is
// a pronoun. A clarification must never silently supply a missing count.
export function evidence(words:string[]) {
  const quantities:number[]=[],positions:number[]=[],colors:typeof colours[number][]=[],relations:string[]=[];
  words.forEach((word,i)=>{
    const ordinal=ordinals.indexOf(word);
    if (ordinal>=0) positions.push(ordinal+1);
    const colour=colours.find(c=>c===word);
    if (colour) colors.push(colour);
    if (["cheaper","cheapest","lower","lowest","less","least"].includes(word)) relations.push("cheapest");
    if (["other","another"].includes(word)) relations.push("other");
    if (rankNumber(words[i-1],word)!==undefined) return;
    if (word==="one" && /^(?:this|that|the|other|another|first|second|third|fourth|fifth|black|blue|red|white|cheaper|cheapest|expensive|priced|wireless|wired|bluetooth|which|last|previous|earlier|priciest|costliest|dearer)$/.test(words[i-1])) return;
    const n=counts.indexOf(word);
    if (n>=0) quantities.push(n);
    else if (/^\d+$/.test(word)) quantities.push(Number(word));
    else if (word==="single") quantities.push(1);
    else if (word==="couple" || word==="pair") quantities.push(2);
  });
  return {quantities,positions,colors,relations};
}

// Deterministic substitute for the offline provider, never a mutation policy.
export function simulatedFragment(frame:Frame):Fragment {
  const {quantities,positions,colors,relations}=evidence(frame.words);
  return {kind:"add",quantity:quantities[0]||null,position:positions[0]??null,colour:colors[0]??null,
    relative:relations[0]==="other"?"other":relations[0]==="cheapest"?"cheapest":null};
}
export const allChoices=(ctx:Context)=>[...ctx.terms??[],...ctx.alternatives??[]];

export function resolveFragment(context:Context,frame:Frame,output:unknown) {
  const parsed=fragmentSchema.safeParse(output);
  if (!parsed.success) throw invalid();
  const f=parsed.data;
  if (f.kind!=="add") return;
  const {quantities,positions,colors,relations}=evidence(frame.words);
  for (const [mentions,value] of [[quantities,f.quantity],[positions,f.position],[colors,f.colour],[relations,f.relative]] as const) {
    if (mentions.length>1 || (mentions[0]??null)!==value) return;
  }
  const quantity=f.quantity??context.draft?.quantity??null;
  if (context.draft && !f.quantity && !f.position && !f.relative && !f.colour &&
      !frame.words.some(w=>/^(it|this|that|them|recommended|suggested)$/.test(w))) return;
  if (context.draft && !context.draft.target && !f.position && !f.relative && !f.colour)
    return {target:null,quantity};
  return {target:choose(context,f),quantity};
}

export {inspectReference} from "./guide-selection";

// A count following a selection can request review only. It never grants authority.
export function selectedQuantity(message:string) {
  const match=/^(?:just |only )?([a-z]+|[1-9]\d{0,2})(?: please)?[.!]?$/i.exec(message.trim());
  if (!match) return;
  const count=Number(match[1])||counts.indexOf(match[1].toLowerCase());
  return count>0?count:undefined;
}

function choose(context:Context,f:Pick<Fragment,"position"|"colour"|"relative">) {
  const shown=context.terms??[],all=allChoices(context);
  const previous=all.find(t=>t.sku===(context.draft?.target??context.focus??context.inspected));
  let choices=context.draft?.family && !f.position?shown.filter(t=>t.product===context.draft?.family):shown;
  if (f.relative==="other") {
    if (!previous) return null;
    choices=shown.filter(t=>t.product!==previous.product);
  }
  if (f.position) {
    const selected=shown[f.position-1];
    choices=choices.filter(t=>t.sku===selected?.sku);
  }
  if (f.colour) {
    if (previous && !f.position && !f.relative) choices=choices.filter(t=>t.product===previous.product);
    choices=all.filter(c=>choices.some(t=>t.product===c.product) && c.option===f.colour);
  } else if (previous && !f.position && !f.relative) choices=[previous];
  if (f.relative==="cheapest" && choices.length) {
    const min=Math.min(...choices.map(t=>Number(t.price)));
    choices=choices.filter(t=>Number(t.price)===min);
  }
  return choices.length===1?choices[0].sku:null;
}

export function askForMissing(context:Context) {
  const draft=context.draft;
  const item=allChoices(context).find(c=>c.sku===draft?.target);
  const label=(t:Recommendation)=>[t.option,t.name].filter(Boolean).join(" ");
  if (item) return "How many "+label(item)+(context.search.category==="keyboard"?" keyboards":context.search.category==="mouse"?" mice":"")+" would you like?";
  if (draft?.family) {
    const variants=allChoices(context).filter(v=>v.product===draft.family);
    return "Which colour of "+variants[0]?.name+" would you like? "+variants.map(v=>v.option).join(" or ")+
      (draft.quantity?". Quantity "+draft.quantity:"")+".";
  }
  const choices=(context.terms??[]).map(label).join(", ");
  return "Which item would you like? "+(draft?.quantity?"I have the quantity as "+draft.quantity+". ":"")+choices+
    ". You can choose by name, colour or position.";
}
