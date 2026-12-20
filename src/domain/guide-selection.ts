import type {Context,Recommendation} from "./assistant";
import {completeRank} from "./display-position";

// Only visible results have positions. Unshown sibling SKUs never take a
// place in the list, even when their price or colour would match.
const interest=/^(?:i (?:like|prefer|choose|pick|am interested in)|i'm interested in|select|choose|pick|go with|let's go with) /;
const inspect=/^(?:show(?: me)?|inspect|tell me (?:more )?about|what about|how about|what is the price of|how much is) /;
const attribute=/^(?:wireless|wired|bluetooth|black|blue|white|red|cheaper|cheapest|less expensive|least expensive)$/;
const demonstrative=/^(?:it|this|that|this one|that one|the one you just recommended)$/;
const productQuestion=/^(?:how much (?:does it cost|is (?:it|this|that))|what(?:'s| is) (?:its|the) (?:price|colour|color|connectivity|stock)|is (?:it|this|that) (?:wireless|wired|available|in stock)|does it (?:have|support) (?:bluetooth|wireless|a backlight|a microphone|noise cancellation)|tell me (?:more )?about it|(?:show me )?(?:its )?(?:details|specs|specifications))$/;

function unique(items:Recommendation[]) {
  return items.length===1?items[0].sku:null;
}

// A1–A3. A complete choice may move focus, never fill a purchasing slot.
// undefined delegates other intents. null keeps invalid positions local.
export function readOnlySelection(message:string,context:Context) {
  const text=message.trim().toLowerCase().replace(/[.!]+$/,"").replace(/\s+/g," ");
  const corrected=text.replace(/^actually,? /,"");
  const subject=interest.test(corrected)?corrected.replace(interest,""):
    corrected.replace(/^my (?:choice|pick|preference) is | is my (?:choice|pick|preference)$/,"");
  // A bare rank answering an open target question belongs to the existing draft path.
  if (context.draft && subject===text) return;
  const rank=completeRank(subject);
  if (rank===undefined) return;
  const rows=context.terms;
  if (context.unresolved || !context.resultsUntil || context.resultsUntil<=Date.now() ||
      !rows || rows.length!==context.refs.length || new Set(context.refs).size!==rows.length ||
      rows.some((r,i)=>r.sku!==context.refs[i])) return null;
  return rows[rank-1]?.sku??null;
}

export function matchesAttribute(t:Recommendation,word:string) {
  const modes=t.connections??[];
  if (word==="wireless") return modes.some(m=>m==="Bluetooth" || m==="receiver");
  if (word==="wired") return modes.some(m=>m==="USB" || m==="3.5mm");
  if (word==="bluetooth") return modes.includes("Bluetooth");
  return t.option===word;
}

// undefined means another route owns this message. null means a reference
// was attempted but did not identify exactly one displayed variant.
export function inspectReference(message:string,context:Context):string|null|undefined {
  const text=message.trim().toLowerCase().replace(/[.!?]$/,"").replace(/\s+/g," ");
  const terms=context.terms??[];
  const focus=[...terms,...context.alternatives??[]].find(t=>t.sku===(context.focus??context.inspected??context.draft?.target));
  if (productQuestion.test(text) || demonstrative.test(text)) return focus?.sku??unique(terms);
  const interested=interest.test(text);
  const question=/^is (.+) (?:wireless|wired|available|in stock|blue|black|white|red)$/.exec(text);
  const subject=question?.[1]??text.replace(interest,"").replace(inspect,"");
  if (demonstrative.test(subject)) return focus?.sku??unique(terms);
  const label=subject.replace(/^(?:the|this|that) /,"");
  const key=label.replace(/ (?:one|option|result|item|product)$/,"");
  if (key==="other" && !context.draft && !context.unresolved) {
    const current=context.focus??context.inspected;
    return terms.length===2 && terms.some(t=>t.sku===current)
      ?unique(terms.filter(t=>t.sku!==current)):null;
  }
  const named=terms.filter(t=>t.name && [t.name,t.option+" "+t.name,t.name+" "+t.option].some(n=>n.toLowerCase()===key));
  if (named.length) return unique(named);
  // Only a complete name token/prefix at a selection boundary. "Find ..." and
  // category searches remain queries. Never turn an ambiguous prefix into a rank.
  if (/^[a-z][a-z -]{2,}$/.test(key) && !attribute.test(key) &&
      !/^(?:keyboard|mouse|headphones|gaming|office|study|music)$/.test(key)) {
    const partial=terms.filter(t=>t.name?.toLowerCase().startsWith(key+" "));
    if (partial.length) return unique(partial);
  }

  const rank=key==="last"?terms.length:completeRank(label);
  if (rank!==undefined) return terms[rank-1]?.sku??null;

  const noun=/^(?:(.+) )?(keyboard|mouse|headphones)$/.exec(label);
  const explicit=subject!==label || subject!==text || key!==label;
  if (/^(?:number |#|result |option )/.test(key)) return null;
  // “Show me wireless” refines a search. “Show me the wireless one” selects.
  if (!explicit || (/^show /.test(text) && subject===label && key===label)) return;
  const group=noun?.[2];
  const choices=group?terms.filter(t=>t.category===({keyboard:"keyboards",mouse:"mice",headphones:"headphones"}[group])
    || (!t.category && context.search.category===group)):terms;
  const qualifier=noun?noun[1]:key;
  if (!qualifier) return choices.find(t=>t.sku===focus?.sku)?.sku??unique(choices);
  if (attribute.test(qualifier)) {
    if (/cheap|expensive/.test(qualifier)) {
      const lowest=Math.min(...choices.map(t=>Number(t.price)));
      return unique(choices.filter(t=>Number(t.price)===lowest));
    }
    return unique(choices.filter(t=>matchesAttribute(t,qualifier)));
  }
  const price=/^(?:(?:one|option) (?:at|for) )?(?:₹|rs\.?|inr)\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(qualifier);
  if (price) return unique(choices.filter(t=>t.price===price[1].replaceAll(",","")+"."+(price[2]??"").padEnd(2,"0")));
  if (interested || (subject!==label && / (?:one|option|result)$/.test(label))) return null;
}

// A complete pointing gesture has no requirement edit. If it resolves to
// several products, keep the current list and ask which card was meant.
export function pointsAtChoice(message:string) {
  const text=message.trim().toLowerCase().replace(/[.!?]$/,"").replace(/\s+/g," ");
  return demonstrative.test(text.replace(interest,"").replace(inspect,""));
}

export function isReadOnlyReference(message:string) {
  const text=message.trim().toLowerCase().replace(/[.!?]$/,"").replace(/\s+/g," ");
  return interest.test(text) || productQuestion.test(text) || inspect.test(text) || text.startsWith("is ") || message.includes("?");
}
