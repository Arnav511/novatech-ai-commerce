import {z} from "zod";
import {invalid,type Context,type Recommendation} from "./assistant";
import {interpret} from "./guide-intent";
import {allChoices,colours,evidence,rankNumber,shoppingWords} from "./shopping-intent";

// The provider classifies references, never catalog IDs, answers or authority.
export const topics={
  battery:["battery","charge","charging","recharge","hours"],dpi:["dpi","sensitivity"],
  connections:["connections","connectivity","connect","bluetooth","wireless","wired","usb","receiver"],
  switches:["switch","switches","linear","membrane"],backlight:["backlighting","backlight","backlit"],
  layout:["layout","size"],microphone:["mic","microphone"],anc:["anc","cancellation","cancelling"],
  form:["form","ear","fit"],color:["colour","color"],buttons:["buttons","programmable"],
  weight:["weight","weigh","heavy","grams"],handedness:["handed","handedness"],
  quietClicks:["quiet","clicks"],arrowKeys:["arrows","arrow"],price:["price","cost","much"],
  stock:["available","availability","stock"],unsupported:["compatible","compatibility","warranty","guarantee"],
};
export const topic=z.enum(Object.keys(topics) as [keyof typeof topics,...(keyof typeof topics)[]]);
export type Topic=z.infer<typeof topic>;
export const meaning=z.strictObject({
  intent:z.enum(["discover","refine","interest","select","question","add","quantity","variant","correct",
    "negate","cancel","unsupported","ambiguous"]),
  position:z.int().min(1).max(5).nullable(),
  relation:z.enum(["current","previous","last","lowest","highest","near"]).nullable(),
  attribute:z.enum([...colours,"wireless","wired","bluetooth"]).nullable(),
  amount:z.int().min(1).max(999999).nullable(),
  quantity:z.int().min(1).max(999).nullable(),
  field:topic.nullable(),
});
export type Meaning=z.infer<typeof meaning>;
const ordinals=["first","second","third","fourth","fifth"];
const categories=["keyboard","keyboards","mouse","mice","headset","headphones"];
const vocabulary=new Set([...shoppingWords,...Object.values(topics).flat(),...categories,...(
  "under below at max maximum minimum above over up within than around roughly about approximately near rs inr "+
  "preferably ideally budget chahiye chaahiye mujhe wala hai bhi plz show find suggest searching looking need "+
  "coding gaming programming office music study meetings commuting classes online linear full membrane active "+
  "quiet noise switches headset backlit arrow keys 75% on-ear over-ear battery life long last lasts "+
  "what what's which how does can has its is are was by of on it support supports need tell work details "+
  "model appealing nicer better deal feels "+
  "looks seems sounds great nice right best favorite favourite preference choice preferred interested choose selected "+
  "type use uses technology duration time many run rated hold tell also works how about number liked looked viewed saw inspected previous previously earlier before back prior original "+
  "highest higher more priciest costliest maximum expensive priced top dearer lowest cheaper cheapest "+
  "actually instead change switch make want show something else different forget cancel stop nah mind "+
  "possible want interested more details give get send tell bit info information explain please thanks").split(" ")]);
const small=/^\d{1,6}(?:\.\d{1,2})?$/;

// Correct only a unique, single-edit category near miss. Never fuzzy match a SKU,
// price, assertion of consent, or action verb.
function category(word:string) {
  if (word.length<4 || !/^[a-z]+$/.test(word)) return;
  const omit=(s:string,i:number)=>s.slice(0,i)+s.slice(i+1);
  const candidates=categories.filter(c=>{
    if (Math.abs(c.length-word.length)>1) return false;
    for (let i=0;i<Math.max(c.length,word.length);i++) {
      if (omit(c,i)===word || omit(word,i)===c || (word.length===c.length && omit(word,i)===omit(c,i))) return true;
    }
    return false;
  });
  return candidates.length===1?candidates[0]:undefined;
}

export function topicOf(words:string[]) {
  const keys=topic.options.filter(k=>topics[k].some(w=>words.includes(w)));
  return keys.length===1?keys[0]:undefined;
}
export function interruption(message:string) {
  return /["“”‘’\x60\n\r]|\b(if|unless|when|provided|maybe|might|don't|dont|no|not|never|remove|replace|clear|delete|order|buy|checkout|pay|purchase|or|both|each|all|plus|except|ignore|said|set|cancel|forget|stop)\b/i.test(message)
    || /\b(?:add|put|take|want)\b.*\b(?:and|also|no|0)\b/i.test(message);
}

export function languageInput(message:string,ctx:Context) {
  // Do not forward unknown free text, contact information, secrets or product names.
  if (interruption(message) || /[@:/\\]|(?:\d[\s.-]*){7}/.test(message)) return;
  let text=message.trim().toLowerCase().replace(/[.!?]$/,"").replace(/₹/g," ").replace(/(\d),(?=\d{3}\b)/g,"$1");
  for (const [i,t] of (ctx.terms??[]).entries()) {
    if (!t.name) continue;
    const name=t.name.toLowerCase();
    const short=name.split(" ")[0];
    const unique=ctx.terms?.filter(x=>x.name?.toLowerCase().startsWith(short+" ")).length===1;
    const match=text.includes(name)?name:unique && short.length>=3 && !vocabulary.has(short)?short:null;
    if (match && text.split(/[\s,]+/).includes(match.split(" ")[0])) text=text.replace(match,ordinals[i]);
  }
  const tokens:string[]=[];
  for (let word of text.split(/[\s,]+/).filter(Boolean)) {
    if (/^\d{1,3}(\.\d{1,2})?k$/.test(word)) word=String(Math.round(Number(word.slice(0,-1))*1000));
    if (vocabulary.has(word) || small.test(word)) tokens.push(word);
    else {
      const corrected=category(word);
      if (!corrected) return;
      tokens.push(corrected);
    }
  }
  if (!tokens.length || tokens.length>32) return;
  const rank=(sku?:string)=>ctx.refs.findIndex(s=>s===sku)+1||null;
  const {category:group,min,max,minInclusive,maxInclusive,conditions}=ctx.search;
  return {tokens,category:group,budget:{min,max,minInclusive,maxInclusive},
    filters:[...new Set(conditions.filter(c=>c.strength==="required").map(c=>c.code))],
    results:ctx.terms?.map((x,i)=>({position:i+1,colour:x.option??null}))??[],
    selected:rank(ctx.focus),inspected:rank(ctx.inspected),previous:rank(ctx.previous),
    pending:ctx.draft?{position:rank(ctx.draft.target??undefined),quantity:ctx.draft.quantity}:null};
}
export type LanguageInput=NonNullable<ReturnType<typeof languageInput>>;

// Facts a model may cite must have lexical support. Selection of which supported
// concept is relevant (e.g. wireless as a question vs a filter) is contextual.
export function positions(words:string[]) {
  return words.flatMap((word,i)=>{
    const n=ordinals.indexOf(word);
    if (n>=0) return [n+1];
    const rank=rankNumber(words[i-1],word);
    return rank===undefined?[]:[rank];
  });
}
const cues={
  previous:["before","previous","earlier","previously","prior","back","original"],
  last:["last"],lowest:["cheaper","cheapest","lowest","less","lower","least"],
  highest:["highest","higher","more","priciest","costliest","dearer","expensive"],
  near:["around","about","near","roughly","approximately"],
};
export function supportedRelation(words:string[]) {
  for (const key of Object.keys(cues) as (keyof typeof cues)[]) {
    if (key==="last" && words.at(-1)==="last" && words.some(w=>topics.battery.includes(w))) continue;
    if (key==="near" && !words.some(w=>small.test(w))) continue;
    if (key==="highest" && words.includes("more") && !words.includes("expensive")) continue;
    if (cues[key].some(w=>words.includes(w))) return key;
  }
  return null;
}

function single(options:Recommendation[]) {return options.length===1?options[0].sku:null;}
export function resolveMeaning(input:LanguageInput,raw:unknown,ctx:Context) {
  const parsed=meaning.safeParse(raw);
  if (!parsed.success) throw invalid();
  const m=parsed.data,w=input.tokens;
  const clarify={kind:"clarify"} as const;
  if (["ambiguous","unsupported","negate","cancel"].includes(m.intent)) return clarify;
  const pos=positions(w);
  if (pos.length>1 || (w.includes("number") && !pos.length) || (pos[0]??null)!==m.position) return clarify;
  const action=["add","quantity","variant","correct"].includes(m.intent);
  const question=m.intent==="question";
  if (m.field && (!question || !topics[m.field].some(word=>w.includes(word)))) return clarify;
  if (!question && w.some(x=>/^(how|what|what's|does|has|which)$/.test(x))) return clarify;
  if (question && !m.field) return clarify;
  const selectors=w.filter(word=>[...colours,"wireless","wired","bluetooth"].includes(word));
  if (m.attribute && !w.includes(m.attribute)) return clarify;
  if (m.intent==="discover" || m.intent==="refine") {
    if (pos.length || m.quantity || m.relation || m.amount || m.attribute || w.some(x=>/^(add|put|cart|basket|take|number)$/.test(x))) return clarify;
    // Only the shopper's terms can contribute filters. Never accept a model-
    // supplied search object, SKU, free text or relaxation of an existing limit.
    const query=w.filter(x=>! /^(pls|plz|na|chahiye|chaahiye|mujhe|hai|bhi|budget|rs|inr|suggest|thanks)$/.test(x))
      .map(x=>x==="max" || x==="maximum"?"at most":x==="minimum"?"at least":x==="quiet" && !w.includes("clicks")?"quiet clicks":x).join(" ");
    const fresh=interpret(query);
    const result=fresh.search.category && fresh.search.category!==ctx.search.category?fresh:interpret(query,ctx);
    return result.call?.name==="search_products"?{kind:"search" as const,result}:clarify;
  }
  const qualifiers=selectors.filter(s=>m.field!=="connections" || !topics.connections.includes(s));
  if (qualifiers.length>1 || (qualifiers[0]??null)!==m.attribute) return clarify;
  const relation=supportedRelation(w);
  if ((m.relation==="current"?null:m.relation)!==relation || (relation && m.position)) return clarify;
  const numbers=w.filter(x=>small.test(x));
  if (relation==="near") {
    if (!m.amount || numbers.length!==1 || Number(numbers[0])!==m.amount) return clarify;
  } else if (m.amount || (!action && numbers.length && !pos.length)) return clarify;
  const terms=ctx.terms??[];
  let choices=terms;
  const focus=ctx.focus??ctx.inspected??ctx.draft?.target;
  if (m.position) choices=terms.slice(m.position-1,m.position);
  else if (relation==="previous") choices=allChoices(ctx).filter(t=>t.sku===ctx.previous);
  else if (relation==="last") choices=terms.slice(-1);
  else if (relation==="near" && m.amount) {
    // A round INR label denotes the displayed price rounded at the last
    // significant digit (2700 -> nearest hundred, 2720 -> nearest ten).
    const unit=10**(String(m.amount).match(/0+$/)?.[0].length??0);
    choices=terms.filter(t=>Math.round(Number(t.price)/unit)*unit===m.amount);
  } else if (relation==="lowest" || relation==="highest") {
    const extreme=(relation==="lowest"?Math.min:Math.max)(...terms.map(t=>Number(t.price)));
    choices=terms.filter(t=>Number(t.price)===extreme);
  } else if (focus && !m.attribute) choices=allChoices(ctx).filter(t=>t.sku===focus);
  if (m.attribute) {
    const attr=m.attribute;
    choices=choices.filter(t=>attr==="wireless"?t.connections?.some(x=>x==="Bluetooth"||x==="receiver"):
      attr==="wired"?t.connections?.some(x=>x==="USB"||x==="3.5mm"):attr==="bluetooth"?t.connections?.includes("Bluetooth"):t.option===attr);
  }
  const target=single(choices);
  if (action) {
    const {quantities}=evidence(w);
    const request=w.some(x=>/^(add|put|place|include|basket|cart)$/.test(x));
    const continuation=ctx.draft && (m.quantity || m.attribute || m.position);
    if ((!request && !continuation) || w.some(x=>/^(if|like|interested|why|how|what|does|is|has|which|tell)$/.test(x)) ||
        quantities.length>1 || (quantities[0]??null)!==m.quantity) return clarify;
    // A price may never double as a quantity. Named multi-colour families
    // still pass through the independent variant check in conversation().
    if (!target || relation==="near") return clarify;
    return {kind:"draft" as const,target,quantity:m.quantity??ctx.draft?.quantity??null};
  }
  if (!target || m.quantity || w.some(x=>/^(add|put|cart|basket)$/.test(x))) return clarify;
  return {kind:"focus" as const,target,field:m.field??undefined};
}
