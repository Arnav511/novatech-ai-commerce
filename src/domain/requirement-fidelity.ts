import {categories,terms} from "./guide-intent";
import {applyChanges,purposes,type Interpretation} from "./guide-semantics";
import {emptySearch,type Context,type Search} from "./assistant";

type Edit=Interpretation["changes"][number];
type Key=Edit["key"];
export type Review={search?:Search;corrected:Key[];rejected:Key[]};
const price=/\b(no more than|at most|up to|below|under|less than|at least|above|over|more than)\s*(?:₹|inr|rs\.?)?\s*(\d+(?:,\d+)*(?:\.\d{1,2})?)(k?)\b(?![.,]\d)(?:\s*(dpi|g|grams?|buttons?|hours?|h|mm|kg)\b|\s*(%))?/gi;
const operators:Record<string,Edit["op"]>={"no more than":"lte","at most":"lte","up to":"lte",
  below:"lt",under:"lt","less than":"lt","at least":"gte",above:"gt",over:"gt","more than":"gt"};
const withdrawal=/\b(?:drop|remove|forget|scratch|ignore|withdraw|no longer|don't need|do not need|any price|no (?:limit|budget|cap))\b/i;
const replace=/\b(?:instead|actually|rather than|replace|switch to|change to|now|only)\b/i;
const soft=/\b(?:prefer(?:ably|red)?|ideally|optional|nice to have|if possible)\b/i;
const negative=/\b(?:not|no|never|without|exclude|avoid|don't|don't want|do not want|instead of|rather than)\s+(?:a |any |the |for )?$/i;

// A1–A2. Evidence is a cross-check on a search delta, never a router or a
// source of action authority. Unknown wording remains with the interpreter.
export function reviewSearch(c:Context,m:Interpretation,text:string):Review {
  const corrected=new Set<Key>(),rejected=new Set<Key>();
  const edits=new Map<Key,Edit>(),anchors=new Map<Key,Edit>();
  const before=c.search;
  const fail=():Review=>({corrected:[],rejected:[...rejected]});
  for (const e of m.changes) {
    if (edits.has(e.key) || !text.toLowerCase().includes(e.source.toLowerCase()) || !e.source.trim()) rejected.add(e.key);
    edits.set(e.key,e);
  }
  if (m.unresolved || rejected.size) return fail();
  const lower=text.toLowerCase().replaceAll("’","'");
  const withdrawn=new Set<Key>();
  function anchor(key:Key,value:string,op:Edit["op"],source:string,index:number) {
    const prefix=lower.slice(0,index).split(/[,;!?]|\b(?:but|and|actually)\b/).at(-1)!.trimStart();
    const local=prefix.split(/\s+/).slice(-5).join(" ");
    const removing=withdrawal.test(local) || /\b(?:instead of|rather than)\s*$/.test(local);
    const negated=negative.test(local);
    const optional=soft.test(local) || /^\s+(?:is )?(?:optional|nice to have|a bonus)\b/i.test(lower.slice(index+source.length));
    if (removing || (negated && (key==="purpose" || key==="category"))) {
      withdrawn.add(key);
      if (negated && !removing && key==="purpose" && before.keywords.includes(value) && !replace.test(lower)) rejected.add(key);
      return;
    }
    if (key==="max" || key==="min" || key==="category" || key==="purpose") {
      if (optional || negated) {rejected.add(key);return;}
    } else if (negated) op="exclude";
    const old=anchors.get(key);
    if (old && (old.op!==op || old.value!==value)) {
      if (!/\b(?:actually|instead|rather|correction|i mean)\b/.test(lower.slice(lower.indexOf(old.source)+old.source.length)))
        rejected.add(key);
    }
    anchors.set(key,{key,value,op,source,strength:optional?"preferred":"required"});
  }
  for (const match of lower.matchAll(price)) {
    const [source,word,n,k,unit,percent]=match,op=operators[word],key=op.startsWith("l")?"max":"min";
    if (percent || unit==="mm" || unit==="kg") {rejected.add(key);continue;}
    const amount=Number(n.replaceAll(",",""))*(k?1000:1);
    if (!Number.isFinite(amount) || amount>9999999 || (n.includes(",") && !/^\d{1,3}(?:,\d{3})+(\.\d{1,2})?$/.test(n))) {
      rejected.add(key);continue;
    }
    if (unit) {
      const field=unit==="dpi"?"dpi":unit.startsWith("h")?"battery":unit.startsWith("g")?"weight":"buttons";
      if (!Number.isInteger(amount)) rejected.add(field);
      else anchor(field,String(amount),op,source,match.index);
    } else anchor(key,amount.toFixed(2),op,source,match.index);
  }
  for (const match of lower.matchAll(/\b[a-z]+(?:-[a-z]+)?\b/g)) {
    const word=match[0];
    if (Object.hasOwn(categories,word)) anchor("category",categories[word as keyof typeof categories],"eq",word,match.index);
    else if (purposes.has(word) && !["online","classes"].includes(word)) anchor("purpose",word,"eq",word,match.index);
    else if (Object.hasOwn(terms,word) && word!=="full") {
      const [key,value,...more]=terms[word];
      anchor(key as Key,more.length?word:value,"eq",word,match.index);
    }
  }
  for (const key of withdrawn) {
    if (anchors.has(key)) continue;
    if (edits.get(key)?.op!=="drop" && (edits.has(key) || key==="purpose" && before.keywords.length ||
        before.conditions.some(f=>f.code===key))) rejected.add(key);
  }
  for (const [key,verified] of anchors) {
    const e=edits.get(key);
    const numeric=key==="max" || key==="min";
    if (e?.op==="drop" && !replace.test(lower) || numeric && /\b(?:no (?:price )?(?:limit|cap)|any price)\b/.test(lower)) {
      rejected.add(key);continue;
    }
    if (e?.strength==="preferred" && verified.strength==="required") {
      // A softer reading may have evidence outside our narrow scope.
      rejected.add(key);continue;
    }
    if (!e || e.op!==verified.op || e.strength!==verified.strength ||
        (numeric?Number(e.value)!==Number(verified.value):e.value!==verified.value)) {
      edits.set(key,verified);
      corrected.add(key);
    }
  }
  for (const [key,e] of edits) {
    if (e.op==="drop" && !withdrawal.test(lower) && !withdrawn.has(key)) rejected.add(key);
    if ((key==="max" || key==="min") && e.op!=="drop" &&
        /\b(?:around|roughly|approx(?:imately)?|about|ish)\s*(?:₹|rs\.?|inr)?\s*\d/i.test(lower)) rejected.add(key);
    if (anchors.has(key) || e.op==="drop") continue;
    // A citation consisting solely of another known field cannot justify a
    // second filter. Don't demand a literal English synonym for every value.
    const source=e.source.toLowerCase().trim();
    // Numeric conditions need a verified comparator, amount and unit above.
    // A cited adjective or an unrelated number is not evidence of a limit.
    if (["weight","battery","buttons","dpi"].includes(key)) rejected.add(key);
    if (key==="min" || key==="max") {
      const numbers=source.replaceAll(",","").match(/\d+(?:\.\d+)?/g);
      const words=/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (hundred|thousand)\b/.exec(source);
      const amount=words?(" one two three four five six seven eight nine ten eleven twelve".split(" ").indexOf(words[1])*
        (words[2]==="hundred"?100:1000)):numbers?.length===1?Number(numbers[0]):NaN;
      const ceiling=/\b(?:budget|cap|ceiling|spend|max(?:imum)?|limit)\b/.test(lower);
      const floor=/\b(?:min(?:imum)?|floor)\b/.test(lower);
      const operator=(ceiling?"lt":"gt")+(/\bexclusive\b/.test(lower)?"":"e");
      if (Number(e.value)!==amount || /\b(?:another|extra|more|less|by|difference|cheaper|percent)\b|%/.test(lower) ||
          ceiling===floor || (key==="max")!==ceiling || soft.test(lower) || e.op!==operator) rejected.add(key);
    }
    const rest=[...anchors.values()].reduce((s,a)=>s.replace(a.source," "),source);
    if (!rest.replace(/\b(?:a|the|and|for|i|want|please|show|me|some|need|with)\b/g,"").match(/[\p{L}\d]/u) ||
        [...anchors.values()].some(a=>a.source.includes(source) && /\d/.test(source))) rejected.add(key);
    if (key==="category" && before.category && e.value!==before.category && !replace.test(lower) && m.intent!=="discover") rejected.add(key);
  }
  if (rejected.size || edits.size>10) return fail();
  const delta={...m,changes:[...edits.values()]};
  if (delta.intent==="refine" && edits.has("purpose") && replace.test(lower)) delta.intent="correct_requirements";
  const switching=before.category && anchors.has("category") && anchors.get("category")?.value!==before.category &&
    (delta.intent==="discover" || replace.test(lower));
  const restart=switching || delta.intent==="discover" && (c.unresolved || /\b(?:start over|new search|from scratch)\b/i.test(lower));
  const search=applyChanges(restart?{search:emptySearch,refs:[]}:c,delta,text);
  if (!search) return {rejected:[...edits.keys()],corrected:[]};
  if (search.min && search.max && (Number(search.min)>Number(search.max) ||
      Number(search.min)===Number(search.max) && (!search.minInclusive || !search.maxInclusive))) rejected.add("max");
  if (before.category && !restart) {
    for (const key of ["max","min"] as const)
      if (before[key] && !search[key] && edits.get(key)?.op!=="drop") rejected.add(key);
    if (before.keywords.some(k=>!search.keywords.includes(k)) && !edits.has("purpose")) rejected.add("purpose");
    for (const f of before.conditions) if (f.strength==="required" && !search.conditions.some(x=>x.code===f.code && x.strength==="required")
        && edits.get(f.code as Key)?.op!=="drop") rejected.add(f.code as Key);
  }
  return rejected.size?fail():{search,corrected:[...corrected],rejected:[]};
}
