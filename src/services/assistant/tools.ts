import "server-only";
import {isDeepStrictEqual} from "node:util";
import {catalog} from "@/server/db/catalog";
import type {Database} from "@/server/db/connection";
import {cartService,lockSelection,type Owner} from "@/services/cart";
import {z} from "zod";
import type {Tx} from "./meter";
import type {Selection} from "@/domain/guide-actions";
import {GuideError} from "@/domain/assistant";
import {decimal} from "@/domain/cart";
import {dictionary,optionRules} from "@/domain/catalog";
import {formatPrice,labels} from "@/domain/discovery";
import {invalid,limits,toolCall,searchSchema,type Preferences,type Condition,type Search,type ToolCall,type Decision} from "@/domain/assistant";
import {ranking,type Specification,type Verified} from "@/domain/recommendation";

type Detail=NonNullable<Awaited<ReturnType<ReturnType<typeof catalog>["detail"]>>>;
type Fact=Detail["specifications"][number]["value"];
const categories={keyboard:"keyboards",mouse:"mice",headphones:"headphones"};
const money=(amount:string)=>BigInt(amount.replace(".",""));
const rules=Object.assign({},...Object.values(dictionary),optionRules) as typeof dictionary[string];

function validate(c:Condition) {
  if (!Object.hasOwn(rules,c.code)) throw invalid();
  const rule=rules[c.code];
  if (!["in","exclude"].includes(c.operator) && c.values.length!==1) throw invalid();
  if (rule.kind!=="number" && !["eq","in","exclude"].includes(c.operator)) throw invalid();
  for (const v of c.values) {
    if (rule.kind==="number" ? !/^\d{1,9}$/.test(v) :
        rule.kind==="boolean" ? !["true","false"].includes(v) : !rule.values?.includes(v)) throw invalid();
  }
}
function values(f:Fact) {
  return f.setValue??[String(f.textValue??f.boolValue??f.numberValue)];
}
function matches(f:Fact|undefined,c:Condition) {
  if (!f || f.state!=="known") return false;
  const n=Number(f.numberValue),limit=Number(c.values[0]);
  switch(c.operator) {
    case "gt":return n>limit;
    case "lt":return n<limit;
    case "gte":return n>=limit;
    case "lte":return n<=limit;
    default:{
      const hit=values(f).some(v=>c.values.includes(v));
      return c.operator==="exclude"?!hit:hit;
    }
  }
}

export function describe(s:Search) {
  return [s.category && categories[s.category],...s.keywords,s.min && (s.minInclusive?"at least ":"over ")+formatPrice(money(s.min)),
    s.max && (s.maxInclusive?"at most ":"under ")+formatPrice(money(s.max)),
    ...s.conditions.filter(c=>c.strength==="required").map(label)].filter(Boolean).join(" · ");
}
export function summarize(context:import("@/domain/assistant").Context) {
  const p=context.preferences;
  const directions={price:"lower price",weight:"lower weight",buttons:"more programmable buttons",battery:"longer battery life"};
  const priorities=p?.priorities.map(k=>directions[k])??[];
  const soft=[...context.search.conditions.filter(c=>c.strength==="preferred").map(label),
    ...p?.directions.filter(k=>!p.priorities.includes(k)).map(k=>directions[k])??[]];
  const filters=[context.unresolved && "Change unresolved · previous results paused.",describe(context.search),
    priorities.length && "Priorities: "+priorities.join(" then "),soft.length && "Prefer: "+soft.join(", ")].filter(Boolean).join(" · ");
  return {filters,results:(context.terms??[]).map(t=>({name:t.name??t.sku,option:t.option,selected:t.sku===context.focus}))};
}
function label(c:Condition) {
  const symbol={exclude:"excluding",in:"",eq:"",lt:"<",lte:"≤",gt:">",gte:"≥"}[c.operator];
  const name=labels[c.code]??c.code;
  if (rules[c.code].kind==="boolean") return ((c.operator==="exclude")!==(c.values[0]==="false")?"without ":"with ")+name.toLowerCase();
  return [name,symbol,c.values.join(" or ")].filter(Boolean).join(" ");
}

function specification(code:string,unit:string|null,f:Fact):Specification {
  const state=f.state;
  if (state!=="known" && state!=="unknown" && state!=="inapplicable") throw invalid();
  return {id:f.id,code,unit,state,value:state!=="known"?null:
    f.numberValue!==null?Number(f.numberValue):f.boolValue??f.textValue??f.setValue};
}

export async function eligible(db:Database,input:Search,sku?:string,limit:number=limits.candidates,prefs?:Preferences) {
  const search=searchSchema.parse(input);
  search.conditions.forEach(validate);
  const minPaise=search.min?money(search.min)+(search.minInclusive?0n:1n):0n;
  const maxPaise=search.max?money(search.max)-(search.maxInclusive?0n:1n):undefined;
  if (maxPaise!==undefined && minPaise>maxPaise) return {products:[],alternatives:[],blocker:"The price bounds don’t overlap."};
  const repo=catalog(db);
  const cards=await repo.list({category:search.category?categories[search.category]:undefined,
    inStock:true,q:search.keywords.join(" "),minPaise,maxPaise});
  const options:Verified[]=[];
  let blocker:string|undefined;
  for (const p of cards) {
    if (sku && !p.matchingSkus.includes(sku)) continue;
    const detail=await repo.detail(p.id);
    if (!detail) continue;
    for (const v of detail.options) {
      if (!p.matchingSkus.includes(v.sku) || !v.stock ||
          v.pricePaise<minPaise || (maxPaise!==undefined && v.pricePaise>maxPaise)) continue;
      const facts=detail.specifications.filter(f=>!f.value.variantId || f.value.variantId===v.id);
      const specs=Object.fromEntries(facts.map(f=>[f.code,specification(f.code,f.unit,f.value)]));
      const checks:Verified["evidence"]["checks"]=search.conditions.map(c=>{
        const fact=specs[c.code];
        return {requirement:c,label:label(c),fact,status:fact?.state!=="known"?fact?.state??"unknown":
          matches(facts.find(f=>f.code===c.code)?.value,c)?"match":"miss"};
      });
      const missed=checks.filter(c=>c.status!=="match");
      const mandatory=missed.find(c=>c.requirement.strength==="required");
      if (mandatory) {
        blocker??=mandatory.status==="miss"?"At least one option misses "+mandatory.label+".":
          (labels[mandatory.requirement.code]??mandatory.requirement.code)+" is "+mandatory.status+" on at least one option.";
        continue;
      }
      const connectivity=facts.find(f=>f.code==="connections")?.value;
      options.push({id:p.id,variantId:v.id,name:p.name,category:p.category,categoryName:p.categoryName,sku:v.sku,
        model:detail.model,colour:facts.find(f=>f.code==="color" && f.value.state==="known")?.value.textValue,
        connections:connectivity?.state==="known"?values(connectivity):[],
        stock:v.stock,revision:String(v.revision),factIds:facts.map(f=>f.value.id),
        evidence:{checks,specs,uses:detail.useCases},
        price:decimal(v.pricePaise),option:v.optionKey,image:p.image,alt:p.alt,unmet:missed.map(c=>c.label),
        facts:facts.map(({code,value})=>(labels[code]??code)+" "+(value.state!=="known"?value.state:
          value.boolValue!==null?(value.boolValue?"yes":"no"):values(value).join(" / ")))});
    }
  }
  const sorted=options.sort(ranking(search,prefs));
  const products=sku?sorted.filter(v=>v.sku===sku):
    sorted.filter((v,i)=>sorted.findIndex(p=>p.id===v.id)===i).slice(0,limit);
  const alternatives=sorted.filter(v=>products.some(p=>p.id===v.id && p.sku!==v.sku));
  if (!products.length && !cards.length && !sku && (search.min || search.max)) {
    const outside=await repo.list({category:search.category?categories[search.category]:undefined,
      inStock:true,q:search.keywords.join(" ")});
    if (outside.length) blocker="There are in-stock results outside your price range.";
  }
  return {products,alternatives,blocker};
}

export async function discover(db:Database,input:Search,sku?:string) {
  return (await eligible(db,input,sku)).products;
}

export async function quote(tx:Tx,owner:Owner,args:Selection) {
  const {sku,product,line}=await lockSelection(tx,owner,args.sku);
  if (product.status!=="published" || !product.active || !sku.active || !sku.stock)
    throw new GuideError("UNAVAILABLE",422,args.sku+" is unavailable. Choose another variant.");
  const resultingQuantity=(line?.quantity??0)+args.quantity;
  if (resultingQuantity>sku.stock)
    throw new GuideError("STOCK",422,"Only "+sku.stock+" available, including units already in your cart.");
  const options=z.array(z.tuple([z.string(),z.string()])).parse(JSON.parse(sku.optionKey));
  return {...args,name:product.name,option:options.map(([,v])=>v).join(" / "),unitPrice:decimal(sku.pricePaise),
    stock:sku.stock,variantId:sku.id,pricePaise:sku.pricePaise,skuRevision:sku.revision,cartRevision:owner.revision,
    resultingQuantity,lineTotal:decimal(sku.pricePaise*BigInt(resultingQuantity))};
}

export type Evidence={decision:Decision;text:string;products:Verified[];alternatives?:Verified[];terms?:Awaited<ReturnType<typeof quote>>};
export async function execute(db:Database,guest:string,search:Search,expected:ToolCall,output:unknown,prefs?:Preferences):Promise<Evidence> {
  const parsed=toolCall.safeParse(output);
  if (!parsed.success || !isDeepStrictEqual(parsed.data,expected)) throw invalid();
  const call=parsed.data;
  if (call.name==="propose_add") {
    const terms=await cartService(db).owned(guest,(tx,owner)=>quote(tx,owner,call.args));
    return {decision:{kind:"proposal",skus:[terms.sku]},products:[],terms,text:"Review this addition."};
  }
  if (call.name==="read_cart") {
    const cart=await cartService(db).read(guest);
    const lines=cart.lines.map(l=>l.sku+" × "+l.quantity+(l.included?"":" (excluded)"));
    return {decision:{kind:"cart",skus:[]},products:[],text:lines.length ?
      lines.join(", ")+". Merchandise subtotal "+formatPrice(money(cart.subtotal))+".":"Your cart is empty."};
  }
  const {products,alternatives,blocker}=await eligible(db,search,call.name==="get_variant"?call.args.sku:undefined,limits.candidates,prefs);
  const filter=describe(search);
  const text=products.length ? "In stock · "+(filter||"all products")+"." :
    "No available "+(call.name==="get_variant"?call.args.sku:"variant")+" meets all requirements ("+filter+"). "+
    (blocker?blocker+" ":"")+"Which requirement would you like to change?";
  return {decision:{kind:products.length?"matches":"noMatch",skus:products.map(p=>p.sku)},products,alternatives,text};
}
