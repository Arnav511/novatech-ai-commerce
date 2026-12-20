import {emptySearch,searchSchema,type Context,type Preferences,type Search} from "./assistant";
import {paise} from "./catalog";
import {decimal} from "./cart";
import {categories,terms} from "./guide-intent";

type Direction=Preferences["directions"][number];
type Adjustment={search:Search;preferences?:Preferences}|{issue:NonNullable<Context["issue"]>};
const budgetIssue={issue:"budget"} as const;
const preferenceIssue={issue:"preference"} as const;
const currency="(?:₹|inr|rs\\.?)?\\s*(\\d{1,3}(?:,\\d{3})+|\\d{1,12})(?:\\.(\\d{1,2}))?(?: rupees)?";
const range=new RegExp("^between "+currency+" and "+currency+"$");
const price=new RegExp("^(.*?)(?:\\s+|^)"+currency+"( more| less)?$");
const limit=999999999n;
function integer(whole:string,fraction="") {
  return BigInt(whole.replaceAll(",",""))*100n+BigInt(fraction.padEnd(2,"0"));
}
export function coherent(s:Search) {
  if (s.min && Number(s.min)===0 || s.max && Number(s.max)===0) return false;
  const low=s.min?paise(s.min)+(s.minInclusive?0n:1n):0n;
  return !s.max || low<=paise(s.max)-(s.maxInclusive?0n:1n);
}

// Only a complete budget instruction can change a ceiling by a delta.
// Never use a card price, a model's computed number or a draft quantity.
function budget(text:string,s:Search):boolean|undefined {
  if (/^(?:remove|forget|drop|clear|ignore) (?:my |the )?(?:budget|price (?:limits?|range))$/.test(text)) {
    Object.assign(s,{max:null,min:null,maxInclusive:true,minInclusive:true});
    return true;
  }
  const span=range.exec(text);
  if (span) {
    const min=integer(span[1],span[2]),max=integer(span[3],span[4]);
    if (max>limit || min>max) return false;
    Object.assign(s,{min:decimal(min),max:decimal(max),minInclusive:true,maxInclusive:true});
    return true;
  }
  const parts=price.exec(text);
  if (parts) {
    const [,verb,n,f,suffix]=parts;
    const value=integer(n,f);
    const delta=/^(?:i can spend another|(?:increase|raise|reduce|decrease|lower|cut) (?:(?:my |the )?(?:budget|limit|maximum)|that|it) by)$/.test(verb);
    const spend=verb==="i can spend";
    if (delta || spend && suffix) {
      if (!s.max || !Number(s.max) || !value || delta && suffix) return false;
      const reduce=suffix===" less" || /^(reduce|decrease|lower|cut)/.test(verb);
      const changed=paise(s.max)+(reduce?-value:value);
      if (changed<=0n || changed>limit) return false;
      s.max=decimal(changed);
      return true;
    }
    const min=/^(at least|over|above|more than|minimum(?: of)?)$/.test(verb);
    if (min || spend || /^(?:under|below|less than|at most|up to|no more than|(?:my |the )?budget(?: is| of)?|make it|(?:set|change) (?:my |the )?budget to)$/.test(verb)) {
      if (suffix || value>limit || verb==="make it" && !/[₹]|inr|rs\.?|rupees/.test(text)) return false;
      if (min) {s.min=decimal(value);s.minInclusive=/^(at least|minimum)/.test(verb);}
      else {s.max=decimal(value);s.maxInclusive=!/^(under|below|less than)$/.test(verb);}
      return true;
    }
  }
  if (/^(?:i can spend|(?:my |the )?budget|between |(?:reduce|decrease|increase|raise|lower|cut|double|halve) (?:that|it|(?:my |the )?budget)|make it [₹])/.test(text) ||
      /^(?:under|over|above|below|at most|at least) [₹\d.,+\- ]+$/.test(text)) return false;
}

export function globalPreferences(p?:Preferences):Preferences|undefined {
  return p?.globalPrice?{directions:["price"],priorities:[],globalPrice:true}:undefined;
}

function direction(t:string):Direction|undefined {
  if (/^(?:(?:lower|less|low) weight|light(?:er)?(?: weight|weight)?(?: mice| mouse)?|weight)$/.test(t)) return "weight";
  if (/^(?:lower |low )?price$/.test(t)) return "price";
  if (/^(?:longer )?battery(?: life)?$/.test(t)) return "battery";
  if (/^(?:more )?(?:programmable )?buttons$/.test(t)) return "buttons";
}

// Closed, whole-clause edits. Unrecognised language stays on the semantic path.
export function adjustment(message:string,c:Context):Adjustment|undefined {
  const text=message.toLowerCase().replaceAll("’","'").replace(/[.!?]$/,"").replace(/\s+/g," ")
    .replace(/^(?:actually|please)[ ,]+/,"").replace(/ please$/,"");
  const change=/^(?:(?:now |instead )?(?:i need|i want|show me|switch to|find) )?(?:a |some )?(headphones|headset|keyboards?|mice|mouse)(?: instead)?( with the same budget)?$/.exec(text);
  if (change && c.search.category && categories[change[1] as keyof typeof categories]!==c.search.category) {
    const {min,max,minInclusive,maxInclusive}=c.search;
    if (change[2] && (!min && !max || c.unresolved)) return budgetIssue;
    return {search:{...emptySearch,category:categories[change[1] as keyof typeof categories],
      ...change[2]?{min,max,minInclusive,maxInclusive}:{}},preferences:globalPreferences(c.preferences)};
  }
  if (/^(?:start over|reset (?:the |my )?search)$/.test(text)) return {search:emptySearch};
  const s=structuredClone(c.search);
  if (/^reset (?:the |my )?preferences$/.test(text) && !c.unresolved)
    return {search:{...s,conditions:s.conditions.filter(x=>x.strength==="required")}};
  const result=budget(text,s);
  if (result!==undefined) {
    if (c.unresolved && c.issue!=="budget") return;
    return result && coherent(s)?{search:s,preferences:c.preferences}:budgetIssue;
  }
  if (c.unresolved && c.issue!=="preference") return;
  const p:Preferences=structuredClone(c.preferences??{directions:[],priorities:[],globalPrice:false});
  const parts=text.split(/,\s*(?!\d)| (?:and|then) /).map(x=>x.replace(/^(?:then |and )/,""));
  if (parts.length>4) return;
  const ordered=/\b(?:priority|first|then|prioriti[sz]e)\b/.test(text);
  if (ordered) p.priorities=[];
  const fields=new Set<string>();
  for (const clause of parts) {
    const drop=/^(?:forget|drop|remove|clear|ignore) (?:my |the )?(.+?)(?: (?:requirement|preference|restriction|limit))?$/.exec(clause);
    if (drop) {
      const code=/^colou?r$/.test(drop[1])?"color":/^(?:connectivity|connections?|bluetooth)$/.test(drop[1])?"connections":direction(drop[1]);
      if (!code) return;
      s.conditions=s.conditions.filter(x=>x.code!==code || drop[1]==="bluetooth" && (x.values.length!==1 || !x.values.includes("Bluetooth")) ||
        code!=="color" && clause.endsWith(" preference") && x.strength==="required");
      p.directions=p.directions.filter(x=>x!==code);
      p.priorities=p.priorities.filter(x=>x!==code);
      if (code==="price") p.globalPrice=false;
      continue;
    }
    const token=clause.replace(/^(?:i |i'd )?(?:always )?(?:prefer|prioriti[sz]e|want|would prefer|need|require|must have|must be|make it) /,"")
      .replace(/ (?:first|is (?:my )?(?:top )?priority|is (?:a )?(?:bonus|must|nice to have|optional|required)|instead)$/,"");
    const light=/^(?:i )?(?:dislike|don't like|do not like|hate|avoid) heavy (?:mice|mouse)$/.test(clause);
    const key=light?"weight":direction(token);
    if (key && (light || ordered || token!==clause || /^(?:lighter|longer|more|lower)/.test(token))) {
      if (/\b(?:need|must|required|require)\b/.test(clause)) return preferenceIssue;
      const category=key==="price"?null:key==="battery"?"headphones":"mouse";
      if (category && s.category && category!==s.category) return preferenceIssue;
      s.category??=category;
      if (!p.directions.includes(key)) p.directions.push(key);
      if (ordered && !p.priorities.includes(key)) p.priorities.push(key);
      if (key==="price" && /\balways\b/.test(clause)) p.globalPrice=true;
      continue;
    }
    if (ordered || token===clause || !Object.hasOwn(terms,token)) return;
    const [code,...values]=terms[token];
    if (!["connections","color"].includes(code)) return;
    const preferred=/\b(?:prefer|bonus|nice to have|optional)\b/.test(clause);
    if (fields.has(code)) return preferenceIssue;
    fields.add(code);
    const replace=/\b(?:instead|make it)\b/.test(clause);
    const old=s.conditions.filter(x=>x.code===code && x.strength==="required");
    const soften=clause.endsWith(" optional") && old.length===1 && old[0].operator==="eq" && old[0].values[0]===values[0];
    if (old.length && !replace && !preferred && !old.some(x=>x.operator==="eq" && x.values[0]===values[0])) return preferenceIssue;
    s.conditions=s.conditions.filter(x=>x.code!==code || (!replace && !soften && preferred && x.strength==="required"));
    s.conditions.push({code,values,operator:values.length===1?"eq":"in",strength:preferred?"preferred":"required"});
  }
  return searchSchema.safeParse(s).success?{search:s,preferences:p.directions.length?p:undefined}:preferenceIssue;
}
