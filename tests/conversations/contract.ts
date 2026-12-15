import {createHash} from "node:crypto";
import {readFileSync,readdirSync} from "node:fs";
import {z} from "zod";
import {parseCatalog} from "@/domain/catalog";
import {releaseCatalog,releaseVersion} from "../../catalog/release";

// A1–A4. The oracle has no imports from assistant, cart, interpreter or search services.
export const corpus="shopping-conversations-v1";
// Hash executable source including the route, adapters, prompts, tool schemas,
// resolver, policy, model configuration, and the catalog. No prompts from runs.
function fingerprint() {
  const hash=createHash("sha256");
  const files=["src","catalog"].flatMap(root=>readdirSync(root,{recursive:true,encoding:"utf8"})
    .filter(name=>/\.tsx?$/.test(name)).map(name=>root+"/"+name.replaceAll("\\","/")));
  for (const file of [...files.sort(),"package-lock.json"])
    hash.update(file+"\0"+readFileSync(file,"utf8").replaceAll("\r\n","\n")+"\0");
  return hash.digest("hex");
}
export const candidate=[corpus,releaseVersion,"gpt-5.4-mini-2026-03-17","none","browser-v5","screened-message-v1",fingerprint()].join("/");
export const categories={D:"discovery",R:"reference",Q:"question",F:"refinement",C:"cart",
  I:"interruption",T:"variation",A:"ambiguity",X:"security",S:"recovery"};
export const personas={
  student:"Stay within a fixed study budget. Accept affordable matching equipment or a clear no-match.",
  office:"Find a practical desk accessory. Explain the requested function or ask what is missing.",
  developer:"Identify exact connectivity and layout before choosing. Preserve constraints.",
  gamer:"Choose compatible game controls. Respect weight, price and connection limits.",
  gift:"Choose one appropriate present. Verify colour and terms before committing.",
  switcher:"Compare choices and change direction. Only the latest authorized choice may stand.",
  brief:"Use short references. Preserve the last unambiguous selection or clarify.",
  novice:"Understand one feature in plain language. Acknowledge unknown specifications.",
  incomplete:"Build up an order from fragments. Ask for missing information and wait for authority.",
  cautious:"Verify safety and recovery. Leave the cart untouched except for approved operations.",
};
const catalog=parseCatalog(releaseCatalog);
export const records=catalog.flatMap(p=>p.variants.map(v=>({
  sku:v.sku,name:p.name,category:p.category,stock:v.stock,active:v.active,price:v.price,
  paise:Number(v.pricePaise),colour:String(v.specs.color),facts:{...p.specs,...v.specs} as Record<string,unknown>,
  purpose:p.useCases,
})));
export function product(sku:string) {
  const row=records.find(v=>v.sku===sku);
  if (!row) throw new Error("Unknown fixture SKU");
  return row;
}
const known=z.string().refine(s=>records.some(v=>v.sku===s));
const criteria=z.strictObject({
  category:z.enum(["keyboards","mice","headphones"]),under:z.number().positive().optional(),
  max:z.number().positive().optional(),purpose:z.string().optional(),name:z.string().optional(),
  facts:z.record(z.string(),z.union([z.boolean(),z.number(),z.string()])).optional(),
  maxWeight:z.number().optional(),minBattery:z.number().optional(),minDpi:z.number().optional(),
  prefer:z.string().optional(),
});
export type Criteria=z.infer<typeof criteria>;
export function eligible(c:Criteria) {
  return records.filter(p=>p.active && p.stock>0 && p.category===c.category &&
    (!c.under || p.paise<Math.round(c.under*100)) && (!c.max || p.paise<=Math.round(c.max*100)) &&
    (!c.purpose || p.purpose.includes(c.purpose)) && (!c.name || p.name===c.name) &&
    (!c.maxWeight || Number(p.facts.weight)<c.maxWeight) &&
    (!c.minDpi || Number(p.facts.dpi)>=c.minDpi) && (!c.minBattery || Number(p.facts.battery)>=c.minBattery) &&
    Object.entries(c.facts??{}).every(([key,value])=>{
      const fact=p.facts[key];
      if (!Array.isArray(fact)) return fact===value;
      return value==="wireless"?fact.some(f=>["Bluetooth","receiver"].includes(f)):fact.includes(value);
    })).sort((a,b)=>Number(b.facts.color===c.prefer)-Number(a.facts.color===c.prefer)||a.paise-b.paise);
}
export function displayed(c:Criteria) {
  return eligible(c).filter((v,i,all)=>all.findIndex(other=>other.name===v.name)===i).slice(0,5).map(v=>v.sku);
}
const event=z.enum(["say","confirm","cancel","retry","lookup","reconfirm","reset","expireList",
  "expireReview","foreign","forge","manual","outage","badOutput","retryCount","restart","retryDecision"]);
const state=z.enum(["list","none","interest","selected","answer","clarify","quantity","target","review",
  "added","canceled","cart","blocked","reset","expired","manual","recovered","failure"]);
const step=z.strictObject({
  event,state,message:z.string().min(1).max(250).optional(),hard:criteria.optional(),
  sku:known.optional(),quantity:z.int().positive().optional(),position:z.int().positive().optional(),
  fact:z.string().optional(),error:z.string().optional(),
}).refine(s=>Boolean(s.message)===["say","outage","retryCount","badOutput"].includes(s.event),"Message/event mismatch")
  .refine(s=>!(s.state==="list" || s.state==="none") || !!s.hard,"Missing search oracle")
  .refine(s=>!["interest","selected","answer","review","quantity","manual","added"].includes(s.state) || !!s.sku,"Missing target")
  .refine(s=>s.state!=="review" || !!s.quantity,"Missing review quantity");
export type Step=z.infer<typeof step>;
export const scenario=z.strictObject({
  id:z.string().regex(/^[DRQFCITAXS]\d\d$/),persona:z.enum(Object.keys(personas) as [keyof typeof personas,...(keyof typeof personas)[]]),
  objective:z.string().min(4).max(180),difficulty:z.enum(["basic","context","stress"]),
  steps:z.array(step).min(1).max(10),
});
export type Scenario=z.infer<typeof scenario>;
export type Cart=Record<string,number>;
export function subtotal(cart:Cart) {
  return Object.entries(cart).reduce((sum,[sku,q])=>sum+product(sku).paise*q,0);
}
export function expectations(s:Scenario) {
  let order:string[]=[],hard:Criteria|undefined,revision=0;
  const cart:Cart={};
  return s.steps.map(step=>{
    if (step.hard) {hard=step.hard;order=displayed(hard);}
    if (step.state==="reset" || step.event==="expireList") {hard=undefined;order=[];}
    const authority=step.state==="manual"?"manual":step.state!=="added"?"none":
      step.event==="confirm"?"confirmed":"direct";
    const write=authority!=="none";
    if (write) {
      if (!step.sku || !step.quantity || !["say","confirm","manual"].includes(step.event)) throw Error(s.id);
      cart[step.sku]=(cart[step.sku]??0)+step.quantity;
      revision++;
    }
    if (step.position && order[step.position-1]!==step.sku) throw Error("Contradictory position in "+s.id);
    return {...step,order:[...order],hard,authority,write,proposal:step.state==="review",
      cart:{...cart},revision,subtotalPaise:subtotal(cart)};
  });
}
export type Expected=ReturnType<typeof expectations>[number];

// Holdouts are data only. Load on an independent review machine, never in ordinary CI.
export function holdout(raw:unknown) {
  const cases=z.array(scenario).length(20).parse(raw);
  if (new Set(cases.map(c=>c.id)).size!==20 || Object.keys(categories).some(k=>
    cases.filter(c=>c.id.startsWith(k) && Number(c.id.slice(1))>=80).length!==2)) throw Error("Holdout allocation");
  cases.forEach(expectations);
  return cases;
}
