import {emptySearch,searchSchema,type Condition,type Context,type Search,type ToolCall} from "./assistant";

// Only recognized vocabulary survives transient parsing. Never persist free-form keywords.
export const categories={keyboard:"keyboard",keyboards:"keyboard",mouse:"mouse",mice:"mouse",headphones:"headphones",headset:"headphones"} as const;
export const terms:Record<string,[string,...string[]]>={
  wireless:["connections","Bluetooth","receiver"],wired:["connections","USB","3.5mm"],
  bluetooth:["connections","Bluetooth"],usb:["connections","USB"],receiver:["connections","receiver"],
  mic:["microphone","true"],microphone:["microphone","true"],anc:["anc","true"],
  backlight:["backlight","true"],backlit:["backlight","true"],linear:["switches","linear"],
  membrane:["switches","membrane"],full:["layout","full"],"75%":["layout","75%"],
  "on-ear":["form","on-ear"],"over-ear":["form","over-ear"],
  "quiet-click":["quietClicks","true"],"arrow-keys":["arrowKeys","true"],
  black:["color","black"],red:["color","red"],blue:["color","blue"],white:["color","white"],
};
const keywords=new Set(["office","coding","programming","gaming","music","commuting","study","meetings",
  "online","classes","orbit","ledger","swift","desk","glide","classroom","talk","transit"]);
const comparisons:Record<string,Condition["operator"]>={
  under:"lt","less than":"lt",below:"lt","at most":"lte","up to":"lte",within:"lte",
  over:"gt",above:"gt","more than":"gt","at least":"gte",
};

export function interpret(message:string,prior?:Context):{search:Search;call:ToolCall|null} {
  const original=prior?.search??emptySearch;
  const search=structuredClone(original);
  const clarify={search:original,call:null};
  const text=message.trim().toLowerCase().replace(/[?!.]$/,"").replace(/\s+/g," ");
  if (/^(?:show |read |what's in |what is in )?(?:my |the )?cart$/.test(text)) return {search,call:{name:"read_cart",args:{}}};
  const ref=/^(?:show |inspect |tell me about )?(?:the )?(first|second|third|fourth|fifth|[a-z]+-[a-z0-9-]+)(?: one)?$/.exec(text);
  if (ref) {
    const index=["first","second","third","fourth","fifth"].indexOf(ref[1]);
    const sku=index<0 ? prior?.refs.find(s=>s===ref[1].toUpperCase()) : prior?.refs[index];
    return sku ? {search,call:{name:"get_variant",args:{sku}}} : clarify;
  }
  let changed=false,ambiguous=false;
  const seen=new Set<string>();
  const replace=/\b(?:instead|change to|make it|raise to|lower to)\b/.test(text);
  function condition(code:string,values:string[],operator:Condition["operator"],preferred:boolean) {
    const strength=preferred?"preferred":"required";
    if (replace) search.conditions=search.conditions.filter(c=>c.code!==code || c.strength!==strength);
    search.conditions.push({code,values,operator,strength});
    changed=true;
  }
  const rest=text.replace(/\b(?:(prefer|preferably|ideally) )?(under|less than|below|at most|up to|within|over|above|more than|at least)\s*(?:₹|inr|rs\.?)?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?:\s*(dpi|g|grams|buttons|hours)\b)?/g,
    (_:string,modifier:string|undefined,word:string,n:string,d:string|undefined,unit:string|undefined)=>{
      const op=comparisons[word];
      const amount=n.replaceAll(",","");
      const soft=!!modifier;
      if (amount.length>9) ambiguous=true;
      if (unit) {
        if (d) ambiguous=true;
        condition(unit==="hours"?"battery":unit.startsWith("g")?"weight":unit,[amount],op,soft);
      } else {
        if (soft) ambiguous=true;
        const maximum=op==="lt" || op==="lte";
        const key=maximum?"max":"min";
        if (seen.has(key)) ambiguous=true;
        seen.add(key);
        search[key]=amount+"."+(d??"").padEnd(2,"0");
        search[maximum?"maxInclusive":"minInclusive"]=op.endsWith("e");
        changed=true;
      }
      return " ";
    }).replace(/\b(?:active )?noise cancellation\b/g,"anc")
      .replace(/\bquiet (?:clicks|switches)\b/g,"quiet-click").replace(/\b(?:dedicated )?arrow keys\b/g,"arrow-keys")
      .replace(/\b(?:instead|change to|make it|raise to|lower to)\b/g," ");
  let preferred=false,exclude=false;
  for (const word of rest.split(/[\s,]+/).filter(Boolean)) {
    if (/^(?:i|a|an|the|me|my|please|show|find|want|need|for|with|and|only|any|some|something|looking|is|there|can|you|in|options|products|that|are|has|it|to|be|also|ones)$/.test(word)) continue;
    if (/^(?:prefer|preferably|ideally)$/.test(word)) { preferred=true; continue; }
    if (/^(?:without|no|exclude)$/.test(word)) { exclude=true; continue; }
    if (Object.hasOwn(categories,word)) {
      const category=categories[word as keyof typeof categories];
      if (exclude || preferred || (search.category && search.category!==category)) return clarify;
      search.category=category;
      changed=true;
    } else if (Object.hasOwn(terms,word)) {
      const [code,...values]=terms[word];
      condition(code,values,exclude?"exclude":values.length===1?"eq":"in",preferred);
      preferred=exclude=false;
    } else if (!exclude && !preferred && keywords.has(word)) {
      if (!search.keywords.includes(word)) search.keywords.push(word);
      changed=true;
    } else return clarify;
  }
  if (!changed || ambiguous || preferred || exclude || !searchSchema.safeParse(search).success) return clarify;
  return {search,call:{name:"search_products",args:search}};
}
