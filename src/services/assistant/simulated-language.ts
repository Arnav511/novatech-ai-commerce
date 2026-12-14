import {positions,supportedRelation,topicOf,type LanguageInput,type Meaning} from "@/domain/guide-language";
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
