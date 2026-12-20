import {z} from "zod";
import {subject,teaching,type Context} from "./assistant";
import {curated,lessons,type Concept} from "./guide-expertise";
import {privateText} from "./guide-semantics";

// The provider never receives these saved values. The only educational input
// is a screened, self-contained current question.
type Teaching=z.infer<typeof teaching>;
export const answerSchema=z.strictObject({topic:z.enum([...subject.options,"unrelated","uncertain"]),answer:z.string()});
export const questionSchema=z.strictObject({question:z.string().min(1).max(500)});
export const offlineText="A general explanation is unavailable right now. You can still ask about listed specifications or use Explore.";
export const redirect="I can help with electronics and shopping. What technology would you like to understand?";
export const currentLimit="I can’t check current releases, offers, prices or benchmark rankings outside this catalog. Check a dated manufacturer or retailer listing.";
export const privateLimit="Please remove personal information, credentials, serial numbers and links before asking.";
export type Lesson={text:string;study?:Teaching;clarify?:boolean};
type Plan=Lesson|{generate:true}|{compare:Concept}|{recommend:true};
export function screened(q:string) {
  return !privateText(q) && !/\b(?:serial|imei|service tag|machine id|device id)\b/i.test(q);
}

const shopping=/\b(?:cart|basket|add|put|place|order|review|wishlist|remove|cancel|checkout|buy now|confirm|purchase|payment|sku|(?:hp|kb|ms)-[\w-]+)\b/i;
const contextual=/\b(?:this|that|these|those|its|previous|selected|displayed|result|option|first|second|third|fourth|fifth|last|runner[- ]up|my pick|your store|in stock)\b/i;
const changing=/\b(?:latest|newest|currently|today|recent(?:ly)?|this (?:week|month|year)|right now|up[- ]to[- ]date|competitor|marketplace|just released|current (?:offers?|deals?|prices?|rankings?|benchmarks?|releases?))\b/i;
const technical=/\b(?:pc|laptops?|computers?|ram|memory|vram|storage|ssds?|nvme|hdds?|drives?|graphics|processors?|cpus?|gpus?|motherboards?|bios|power supply|monitors?|displays?|oled|lcd|ips|screens?|refresh|keyboards?|mechanical|switches|mouse|mice|dpi|polling|headphones?|headsets?|earbuds?|speakers?|audio|anc|impedance|bluetooth|wi-?fi|usb|ethernet|connectivity|latency|gaming|programming|coding|productivity|upgrad\w*|hardware|electronics)\b/i;
const intent=/^(?:please |can you |could you )?(?:what|how|why|which|when|is|are|do|does|can|will|should|would|explain|describe|compare|teach|tell me|help me understand|give me)\b/i;

function depth(q:string):Teaching["depth"] {
  if (/\b(?:technical|detail|advanced|deeper|in depth)\b/.test(q)) return "technical";
  if (/\b(?:simple|simpler|simply|beginner|new|basics)\b/.test(q)) return "simple";
  return /\bexample\b/.test(q)?"example":"practical";
}

// Local follow-ups deliberately cover only known subjects. Do not reconstruct
// an arbitrary prior answer from a broad subject category.
const memory={
  simple:"RAM is temporary workspace. Opening more apps takes more space.",
  technical:"RAM holds active data for the processor. If memory pressure forces the system to page data to storage, switching apps can slow down.",
  example:"For example, a game and a browser share RAM. Closing tabs can leave more working space for the game.",
  practical:"Check memory use during the task that feels slow. More RAM may not help if you already have spare capacity.",
};
function followUp(s:Teaching|undefined,q:string):Lesson {
  if (!s) return {text:"Which electronics topic would you like me to explain?",clarify:true};
  const d=depth(q),study={...s,depth:d};
  if (s.topic==="memory") return {study,text:memory[d]};
  if (Object.hasOwn(lessons,s.topic)) {
    const sentences=lessons[s.topic as Concept].split(/(?<=\.) /);
    return {study,text:d==="simple"?sentences[0]:d==="practical"?sentences.slice(1).join(" "):sentences.join(" ")};
  }
  return {study,clarify:true,text:"Could you name the technology again and include the detail you want? I don’t keep the previous answer."};
}

export function lessonPlan(message:string,c?:Context):Plan|undefined {
  const q=message.toLowerCase().replaceAll("’","'").replace(/[?!.]+$/,"").replace(/\s+/g," ");
  if (shopping.test(q)) {
    const [intro,action]=q.split(/\s+and\s+|[?.!;]\s+/);
    if (action && shopping.test(action) && /^(?:what (?:is|are)|explain)\b/.test(intro)) {
      const topic=curated(intro);
      return {text:(topic?lessons[topic]+" ":"")+"Please ask the shopping question separately. I haven’t changed your cart.",clarify:true};
    }
    return;
  }
  if (changing.test(q) && (technical.test(q) || /\b(prices?|marketplace|offers?|deals?|benchmarks?|rankings?|availability|compatibility)\b/.test(q)))
    return {text:currentLimit};
  if (/^(?:i'm |i am )?(?:completely )?new to this$/.test(q) ||
      /^(?:can you |could you )?(?:explain (?:that|it|the previous answer)(?: more)? (?:simply|technically|in detail)|give me (?:a technical explanation|more technical detail|an example)|why does (?:that|it) matter|how does (?:it|that) affect gaming|do i (?:really )?need (?:it|that))$/.test(q))
    return followUp(c?.study,q);
  const concept=curated(message);
  if (concept) return {text:lessons[concept],study:{topic:concept,depth:depth(q)}};
  if (!intent.test(q)) return;
  if (/\b(?:work with|compatible|compatibility|support my|fit (?:my|this)|can i upgrade (?:my|the) (?:ram|memory))\b/.test(q)) {
    // Keep a bare compatibility question about a focused item on the
    // catalog path. Only give prerequisite guidance for a stated scenario.
    if ((c?.focus || c?.inspected) && !technical.test(q)) return;
    if (/\b(?:motherboard|cpu|processor|ram|memory)\b/.test(q))
      return {text:"I can’t verify compatibility yet. Check memory slots and supported memory types, or the CPU socket and BIOS support list. Which motherboard or laptop model do you have?"};
    return {text:"I can’t verify compatibility from that alone. Which connector, port or Bluetooth support does your device have?"};
  }
  const [head,tail,...extra]=q.split(/\s+(?:and|also)\s+(?=which|what|does|do|can|is|how)/);
  const mixed=tail && curated(head);
  if (mixed) {
    if (!extra.length && /^(?:which|do|does) (?:of )?(?:the )?(?:these|those|displayed|listed) (?:displayed )?(?:headphones|mice|keyboards|products|options|ones) (?:supports?|have|has) (?:it|that|this|anc)$/.test(tail) &&
        (!tail.endsWith(" anc") || mixed==="anc")) return {compare:mixed};
    return {text:lessons[mixed]+" Please ask about one listed item separately so I can verify its specifications."};
  }
  if (/^which (?:mouse|keyboard|headphones|one|product) should i (?:buy|choose|pick) (?:from|of) these$/.test(q))
    return {recommend:true};
  if (contextual.test(q.replace("new to this","")) ||
      /\b(?:your|my options|do you have|can i get|for me|returns?|refunds?|delivery|policy|products?)\b/.test(q) ||
      /^which (?:mouse|mice|keyboard|headphones?|headset|one)\b/.test(q) ||
      /\b(?:dpi|weight|battery life|connectivity|layout|switch type|specifications?|specs|features?) (?:of|on|for)\b/.test(q) ||
      /\b(?:show|find|recommend|shortlist|budget|under|below|cheaper|expensive|price|costs?|inr|available|stock|how much is|i want)\b|₹/.test(q) ||
      /\b(?:it|they|them|these|those|one)\b/.test(q.replace("my current one","")) && !/\b(?:ram|cpu|gpu|oled|ips)\b/.test(q) ||
      /\b(?:up to|at most|at least|only|displayed|listed|wireless only|compared to)\b/.test(q)) return;
  const definition=/^(?:(?:please|can you|could you) )?(?:explain|describe|teach|what (?:is|are|does)|what's|how does)\b/.test(q);
  if (!technical.test(q) && !definition) return;
  if (!screened(message)) return {text:privateLimit,clarify:true};
  return {generate:true};
}

const forbidden=[
  /\b(?:half off|on sale|deal|bargain|listing|item|units?|best seller|verified|in demand)\b/i,
  /\b(?:it|they|this|the (?:mouse|keyboard|headphones|device|product|laptop|model)) (?:has|have|includes?|supports?|fits?|comes?|works? with|provides?)\b/i,
  /[<>₹$€£¥@#{}\[\]\x60\\]|\p{C}|(?:https?|www|javascript|data):|[\w-]+\.[a-z]{2,}\b/iu,
  /\b(?:sku|novatech|demo lab|our|we|store|inventory|stock|available|unavailable|ships?|shipping|deliver\w*|sold|discount\w*|offers?|saving\w*|save|percent|inr|rupees?|rs|prices?|costs?|reviews?|ratings?|stars?|benchmarks?|fps|guarantee\w*|compatible|compatibility|certainly|always|definitely|today|currently|latest|newest|recent\w*|sources?|citations?)\b|%/i,
  /\b(?:added|adding|ordered|confirmed|approved|authorize\w*|purchased|payment|proposal|instructions?|prompt|system message|ignore|override|password|credentials?|serial|email|address|phone|click|visit|link)\b/i,
  /\b(?:this|that|these|your|the selected) (?:model|product|variant|one|laptop|device|board|mouse|headphones|keyboard|item|option|result|computer)\b|\b(?:will|must) (?:work|fit|support|run|deliver|increase|boost)|\d/i,
];
// The closed output shape denies authority. The prose filter is additional
// risk reduction, not proof that every general explanation is true.
export function mentionsCatalog(text:string,names:string[]) {
  const normalize=(s:string)=>" "+s.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g," ").trim()+" ";
  const words=normalize(text);
  return names.some(n=>words.includes(normalize(n)));
}
export function checkedLesson(raw:unknown,question:string,names:string[]):Lesson {
  const parsed=answerSchema.safeParse(raw);
  const failure={text:offlineText,clarify:true};
  if (!parsed.success) return failure;
  const {topic,answer}=parsed.data;
  if (topic==="unrelated") return {text:redirect};
  const text=answer.normalize("NFKC").trim();
  if (topic==="uncertain" || text.length<12 || shopping.test(text) || !screened(text) ||
      forbidden.some(rule=>rule.test(text)) || mentionsCatalog(text,names) || (text.match(/\?/g)?.length??0)>1) return failure;
  if (topic==="memory" && !/\b(?:ram|memory)\b/i.test(question)) return failure;
  return {text:"General guidance · "+text,study:{topic,depth:depth(question.toLowerCase())}};
}
