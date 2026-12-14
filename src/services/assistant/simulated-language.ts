import {languageInput,positions,supportedRelation,topicOf,type LanguageInput,type Meaning} from "@/domain/guide-language";
import {emptySearch,type Context} from "@/domain/assistant";
import {interpret} from "@/domain/guide-intent";
import type {Interpretation,Packet} from "@/domain/guide-semantics";
import {colours,evidence} from "@/domain/shopping-intent";

// Deterministic substitute only. No expected outcomes, IDs, catalog or writes.
export function simulatedMeaning({tokens:w,category,pending}:LanguageInput):Meaning {
  const rank=positions(w)[0];
  const position=rank>=1 && rank<=5?rank:null;
  const relation=supportedRelation(w);
  const field=topicOf(w);
  const question=w.some(x=>["how","does","what","what's","has","can","explain","tell"].includes(x)) ||
    (!!field && w.some(x=>["it","its","this","that"].includes(x)));
  const action=w.some(x=>["add","put","cart","basket","include"].includes(x));
  const search=w.some(x=>/^(keyboards?|mouse|mice|headset|headphones|under|below|max|most|within|only)$/.test(x));
  const intent=action?"add":question && field?"question":position || relation?"select":search?
    category?"refine":"discover":pending && evidence(w).quantities.length?"quantity":"ambiguous";
  const attr=colours.find(x=>w.includes(x))??(intent==="question" && field==="connections"?null:
    (["wireless","wired","bluetooth"] as const).find(x=>w.includes(x))??null);
  const count=relation==="near"?null:evidence(w).quantities[0];
  return {intent,position,relation,attribute:intent==="select" || intent==="question"?attr:null,
    field:intent==="question"?field??null:null,amount:relation==="near"?Number(w.find(x=>/^\d+$/.test(x)))||null:null,
    quantity:count && count<=999 && (intent==="add"||intent==="quantity")?count:null};
}

// Historical heuristic for repeatable regression runs only. This never decides
// whether a shopper message qualifies for interpretation or provider transport.
export function simulatePacket(input:Packet):Interpretation {
  const {message,cards}=input;
  const c:Context={search:input.requirements,refs:cards.map(x=>x.sku),
    terms:cards.map(x=>({...x,option:x.colour,revision:"",variantId:"",stock:0}))};
  const words=languageInput(message,c);
  const base:Interpretation={intent:"ambiguous",changes:[],unresolved:false,field:null,
    mention:null,other:null,position:null,attribute:null,relation:null,quantity:null,amount:null};
  const rejected=colours.filter(x=>message.toLowerCase().split(/\W+/).includes(x));
  if (rejected.length===1 && /\b(do not|don['’]?t|without|exclude)\b/i.test(message) && !/\b(add|cart|put)\b/i.test(message))
    return {...base,intent:"negate",changes:[{key:"color",op:"exclude",value:rejected[0],strength:"required",source:message}]};
  if (!words) return base;
  const m=simulatedMeaning({...words,pending:input.pending});
  if (m.intent!=="discover" && m.intent!=="refine") return {...base,...m};
  const query=words.tokens.filter(w=>! /^(pls|plz|na|chahiye|chaahiye|mujhe|hai|bhi|budget|rs|inr|suggest|thanks)$/.test(w))
    .map(w=>w==="max" || w==="maximum"?"at most":w==="minimum"?"at least":
      w==="quiet" && !words.tokens.includes("clicks")?"quiet clicks":w).join(" ");
  const {search:s,call}=interpret(query,{search:emptySearch,refs:[]});
  if (call?.name!=="search_products") return base;
  type Edit=Interpretation["changes"][number];
  const changes:Edit[]=[];
  const add=(key:Edit["key"],value:string,op:Edit["op"]="eq",strength:Edit["strength"]="required")=>
    changes.push({key,value,op,strength,source:message.slice(0,180)});
  if (s.category) add("category",s.category);
  if (s.max) add("max",s.max,s.maxInclusive?"lte":"lt");
  if (s.min) add("min",s.min,s.minInclusive?"gte":"gt");
  for (const word of s.keywords) add("purpose",word);
  for (const f of s.conditions) add(f.code as Edit["key"],f.values.length===1?f.values[0]:
    f.values.includes("Bluetooth")?"wireless":"wired",f.operator==="in"?"eq":f.operator,f.strength);
  return {...base,intent:s.category!==c.search.category?"discover":"refine",changes};
}
