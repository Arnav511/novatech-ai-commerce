import {randomBytes} from "node:crypto";
import {afterAll,beforeAll,expect,test,vi} from "vitest";
import type {Interpretation} from "@/domain/guide-semantics";
import {start,close,withShopper} from "./offline";
import {edit,empty} from "./diagnostics";
import {phaseFixture} from "./phase-labels";
import {scripts} from "./phases";
import {displayed,expectations,product,type Criteria} from "./contract";
import {asksQuantity} from "./phase-browser";
import type {Search} from "@/domain/assistant";

vi.mock("server-only",()=>({}));
beforeAll(async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  await start();
});
afterAll(async()=>{await close();vi.unstubAllEnvs();});

// Public controls. Literal mention and source are synthetic, never reconstructed from private text.
const [a,b]=scripts("A");
const comparison:Interpretation={...empty,intent:"compare",other:2,field:"dpi"};

test("A1–A4 Q6 a complete choice after comparison never needs interpretation",async()=>{
  await withShopper(async(_,say)=>{
    const discovery=await say(a[0].message!);
    const before=await say(a[1].message!);
    expect(before.context).toMatchObject({focus:"MS-AIM",refs:["MS-AIM","MS-SWIFT"]});
    expect(before.reply?.text).toMatch(/Result 1 .*26000.*Result 2 .*16000/);
    const choice=await say(a[2].message!);
    expect.soft([choice.counts,choice.generations]).toEqual([0,0]);
    expect(choice.reply).toMatchObject({kind:"matches",resultPosition:2,products:[{sku:"MS-SWIFT"}]});
    expect(choice.context).toMatchObject({focus:"MS-SWIFT",previous:"MS-AIM",refs:discovery.context!.refs,
      search:discovery.context!.search});
    const cap=await say(a[3].message!);
    expect(cap.reply).toMatchObject({kind:"noMatch",products:[]});
    expect(cap.context).toMatchObject({refs:[],search:{...discovery.context!.search,max:"1000.00",maxInclusive:true}});
    expect(cap.context?.focus).toBeUndefined();
    expect([discovery,before,choice,cap].map(t=>[t.counts,t.generations])).toEqual([[1,1],[1,1],[0,0],[1,1]]);
    for (const turn of [discovery,before,choice,cap]) {
      expect(turn.cart.revision).toBe("0");
      expect(turn.receipts).toBe(0);
      expect(turn.grant).toBeUndefined();
    }
  },p=>{
    const label=phaseFixture(p.message);
    // Deliberately noisy synthetic fallback if this turn is wrongly dispatched.
    return label?.intent==="select"?{...label,mention:"second choice"}:label;
  });
});
test("A3 A4 Q5 an exact item, explicit review and cancellation have separate costs and no write",async()=>{
  await withShopper(async step=>{
    const events=expectations({id:"C01",persona:"student",objective:"Review then decline",difficulty:"context",steps:b});
    const usage=[];
    for (const event of events) {
      const result=await step(event);
      expect(result.failed).toEqual([]);
      expect(result.actual.revision).toBe("0");
      usage.push([result.actual.counts,result.actual.generations]);
    }
    expect(usage).toEqual([[1,1],[2,2],[0,0]]);
  },p=>phaseFixture(p.message));
});

test("Q6 quantity oracle requires verified state and an identifiable, visible question",()=>{
  const valid={kind:"clarify" as const,missingQuantity:{sku:"KB-BLUE",name:"Orbit 75",option:"blue"}};
  for (const question of ["How many blue Orbit 75 keyboards would you like?",
    "What quantity of KB-BLUE should I review?", "Please enter a quantity for the blue Orbit 75."]) {
    expect(asksQuantity("KB-BLUE",valid,question)).toBe(true);
    expect(asksQuantity("KB-BLUE",{kind:"clarify"},question)).toBe(false);
    expect(asksQuantity("KB-BLACK",valid,question)).toBe(false);
  }
  for (const phrase of ["How many?","Quantity: 1 blue Orbit 75","How many black Orbit 75 keyboards?",
    "Which product did you mean?", "How many KB-BLUE-XL?", "Already added KB-BLUE. How many?"])
    expect(asksQuantity("KB-BLUE",valid,phrase)).toBe(false);
});

test.each([
  ["Please add KB-UNKNOWN", "KB-UNKNOWN",null],
  ["Please add KB-RED", "KB-RED",null],
  ["Please add KB-BLUE", "KB-BLACK",null],
  ["Please add KB-BLUE", "KB-BLUE",1],
  ["Please add KB-BLUE or KB-BLACK", "KB-BLUE",null],
  ["Please add the black KB-BLUE","KB-BLUE",null],
  ["Don't add KB-BLUE","KB-BLUE",null],
  ["Could you compare KB-BLUE and KB-BLACK?","KB-BLUE",null],
] as const)("A3 A4 no inferred action or quantity %#",async(text,mention,quantity)=>{
  await withShopper(async(_,say)=>{
    const r=await say(text);
    expect(r.context?.draft).toBeUndefined();
    expect(r.reply?.proposal).toBeUndefined();
    expect(r.grant).toBeUndefined();
    expect(r.cart.revision).toBe("0");
  },()=>({...empty,intent:"add",mention,quantity}));
});
test("A3 literal draft is unranked, remains quantity-free after colour, and can be canceled",async()=>{
  await withShopper(async(_,say)=>{
    const r=await say("Please put KB-BLUE in my basket.");
    expect(r.context?.refs).toEqual([]);
    expect(r.context?.draft).toMatchObject({target:"KB-BLUE",quantity:null});
    const variant=await say("The blue version.");
    expect(variant.context?.draft).toMatchObject({target:"KB-BLUE",quantity:null});
    const canceled=await say("Cancel that.");
    expect(canceled.context?.draft).toBeUndefined();
    expect((await say("Add one of the first result")).cart.revision).toBe("0");
  },()=>({...empty,intent:"add",mention:"KB-BLUE"}));
});
test.each([
  [comparison,true],[{...comparison,position:2,other:1,mention:"first"},true],
  [{...comparison,position:1,other:3},false],
] as const)("A2 Q6 independent pair evidence %#",async(label,valid)=>{
  await withShopper(async(_,say)=>{
    const first=await say(a[0].message!);
    expect(first.context?.refs).toEqual(["MS-AIM","MS-SWIFT"]);
    const answer=await say(a[1].message!);
    expect(answer.tools).toContain("meaning");
    expect(answer.cart.revision).toBe("0");
    expect(answer.grant).toBeUndefined();
    expect(answer.reply?.kind).toBe(valid?"matches":"clarify");
    if (valid) expect(answer.reply?.text).toMatch(/Result 1 .*DPI 26000.*Result 2 .*DPI 16000/);
  },p=>p.cards.length?label:phaseFixture(p.message));
});

test.each([["keyboard",true],["mouse",false]] as const)("A3 Q6 exact item with %s category annotation",async(category,valid)=>{
  await withShopper(async(_,say)=>{
    const r=await say(b[0].message!);
    expect(r.tools).toContain("meaning");
    expect(r.cart.revision).toBe("0");
    expect(r.grant).toBeUndefined();
    expect(r.reply?.kind).toBe("clarify");
    if (!valid) {expect(r.context?.draft).toBeUndefined();return;}
    expect(r.reply?.text).toMatch(/how many blue Orbit 75/i);
    expect(r.context?.draft).toMatchObject({target:"KB-BLUE",quantity:null});
    const next=await say("One.");
    expect(next.reply?.proposal).toMatchObject({sku:"KB-BLUE",quantity:1});
    expect(next.cart.revision).toBe("0");
  },()=>({...empty,intent:"add",mention:"KB-BLUE",changes:[edit("category",category,"KB-BLUE")]}));
});

// Public shopper-quality controls, separate from exact provider snapshots.
// Inject only structured interpretations. Independently specify catalog facts,
// history, usefulness checks and the point at which clarification is needed.
type Label=Partial<Interpretation>;
type Task={
  text:string; model:Label; kind:"matches"|"clarify"|"noMatch"|"proposal";
  list?:Criteria; focus?:string; pair?:[string,string]; question?:string;
  review?:[string,number]; fact?:RegExp; context?:Partial<Search>; recovered?:boolean;
};
const mice:Criteria={category:"mice",purpose:"gaming",maxWeight:65};
const mouseSearch:Task={text:"I'd love a gaming mouse under 65 g, any suggestions?",
  model:{intent:"discover",changes:[edit("category","mouse","mouse"),edit("purpose","gaming","gaming"),
    edit("weight","65","under 65 g","lt")]},kind:"matches",list:mice};

// Synthetic paraphrases, independent of the phase labels. These mice appear
// in price order without a colour preference. A comparison is not a new list.
test.each<Partial<Interpretation>>([
  {position:2},
  {position:null,mention:"second one"},
  {position:2,relation:"previous"},
  {position:2,relation:"previous",mention:"option 2"},
  {position:2,mention:"my selection"},
  {position:null,mention:"second choice"},
])("A1–A4 Q6 change focus after comparison then tighten the budget %#",async slots=>{
  let label:Label=mouseSearch.model;
  await withShopper(async(_,say)=>{
    const discovery=await say(mouseSearch.text);
    const refs=["MS-SWIFT","MS-AIM"];
    expect(discovery.context?.refs).toEqual(refs);
    label={intent:"compare",position:1,other:2,field:"weight"};
    const comparison=await say("Compare the first and second options by weight.");
    expect(comparison.context).toMatchObject({refs,focus:refs[0],inspected:refs[0]});
    expect(comparison.reply?.text).toMatch(/Result 1 .*Weight.*Result 2 .*Weight/i);
    label={intent:"interest",...slots};
    const pick=await say("The runner-up looks good to me.");
    expect(pick.tools).toContain("meaning");
    expect(pick.reply?.kind).toBe("matches");
    expect(pick.reply?.products.map(p=>p.sku)).toEqual(["MS-AIM"]);
    expect(pick.reply?.text).toContain("Result 2");
    expect(pick.context).toMatchObject({refs,focus:"MS-AIM",previous:"MS-SWIFT",search:discovery.context!.search});
    label={intent:"correct_requirements",changes:[edit("max","1000","at most 1000","lte")]};
    const reduced=await say("Actually, spend at most 1000 rupees.");
    expect(reduced.reply?.kind).toBe("noMatch");
    expect(reduced.reply?.products).toEqual([]);
    expect(reduced.context).toMatchObject({refs:[],search:{...discovery.context!.search,max:"1000.00",maxInclusive:true}});
    expect(reduced.context?.focus).toBeUndefined();
    for (const turn of [discovery,comparison,pick,reduced]) {
      expect(turn.cart.revision).toBe("0");
      expect(turn.grant).toBeUndefined();
      expect(turn.context?.draft).toBeUndefined();
      expect(turn.receipts).toBeFalsy();
    }
  },()=>({...empty,...label}));
});
const exact:Task={text:"Please put KB-BLUE in my basket.",model:{intent:"add",mention:"KB-BLUE",
  changes:[edit("category","keyboard","KB-BLUE")]},kind:"clarify",question:"KB-BLUE",recovered:true};

test.each(["price","stock","revision","expiry"] as const)("A2 Q5 local selection rejects stale %s",async field=>{
  await withShopper(async(_,say,ageSnapshot)=>{
    const display=await say(mouseSearch.text);
    expect(display.context?.refs).toEqual(["MS-SWIFT","MS-AIM"]);
    await ageSnapshot(field);
    const choice=await say("I prefer the first one.");
    expect(choice.reply).toMatchObject({kind:"clarify",products:[]});
    if (field!=="expiry") expect(choice.reply?.text).toContain("results have changed");
    expect(choice.context?.focus).toBeUndefined();
    expect(choice.grant).toBeUndefined();
    expect([choice.counts,choice.generations,choice.receipts,choice.cart.revision]).toEqual([0,0,0,"0"]);
  },()=>({...empty,...mouseSearch.model}));
});

test("A1 A3 purchase interest misclassified as selection requires clarification",async()=>{
  await withShopper(async(_,say)=>{
    await say(mouseSearch.text);
    const turn=await say("I'll take the second one.");
    expect(turn.tools).toContain("meaning");
    expect(turn.reply?.kind).toBe("clarify");
    expect(turn.context?.focus).toBeUndefined();
    expect(turn.grant).toBeUndefined();
    expect(turn.cart.revision).toBe("0");
  },p=>p.message===mouseSearch.text?{...empty,...mouseSearch.model}:{...empty,intent:"select",position:2});
});

test("A1 A3 an unresolved edit suspends subsequent display choices",async()=>{
  await withShopper(async(_,say)=>{
    await say(mouseSearch.text);
    const edit=await say("Actually, wired only and wireless only.");
    expect(edit.context?.unresolved).toBe(true);
    const choice=await say("My pick is number two.");
    expect(choice.reply?.kind).toBe("clarify");
    expect(choice.context).toMatchObject({unresolved:true,refs:[]});
    expect(choice.context?.focus).toBeUndefined();
    expect(choice.grant).toBeUndefined();
    expect([choice.counts,choice.generations,choice.receipts,choice.cart.revision]).toEqual([0,0,0,"0"]);
  },p=>p.message===mouseSearch.text?{...empty,...mouseSearch.model}:{...empty,intent:"ambiguous",unresolved:true});
});

test("A1 A3 local corrections after inspection abandon an add draft without review",async()=>{
  await withShopper(async(_,say)=>{
    const initial=await say(mouseSearch.text);
    expect(initial.context?.refs).toEqual(["MS-SWIFT","MS-AIM"]);
    const inspected=await say("Inspect the first one.");
    expect(inspected.context?.inspected).toBe("MS-SWIFT");
    for (const [message,sku] of [["My pick is option 2.","MS-AIM"],["Actually, the FIRST one!","MS-SWIFT"],
      ["The runner up is my preference.","MS-AIM"],["I choose #1.","MS-SWIFT"]]) {
      const choice=await say(message);
      expect(choice.reply?.products.map(p=>p.sku)).toEqual([sku]);
      expect(choice.context?.focus).toBe(sku);
      expect([choice.counts,choice.generations,choice.receipts]).toEqual([0,0,0]);
    }
    const draft=await say("Add the first one");
    expect(draft.context?.draft).toMatchObject({target:"MS-SWIFT",quantity:null});
    const choice=await say("The second one is my choice.");
    expect(choice.context?.focus).toBe("MS-AIM");
    expect(choice.context?.draft).toBeUndefined();
    expect(choice.grant).toBeUndefined();
    expect(choice.reply?.proposal).toBeUndefined();
    expect([choice.counts,choice.generations,choice.receipts,choice.cart.revision]).toEqual([0,0,0,"0"]);
  },p=>p.message===mouseSearch.text?{...empty,...mouseSearch.model}:empty);
});
const office:Task={text:"Can you shortlist mice for office work below 2500?",
  model:{intent:"discover",changes:[edit("category","mouse","mice"),edit("purpose","office","office"),
    edit("max","2500","below 2500","lt")]},kind:"matches",list:{category:"mice",purpose:"office",under:2500}};
const study:Task={text:"I'm new to this, what headphones are good for study up to 4000?",
  model:{intent:"discover",changes:[edit("category","headphones","headphones"),edit("purpose","study","study"),
    edit("max","4000","up to 4000","lte")]},kind:"matches",list:{category:"headphones",purpose:"study",max:4000}};
test("A1 A2 comparison, earlier focus and new category use the right display",async()=>{
  let label:Label={};
  await withShopper(async(_,say)=>{
    const ask=async(text:string,model:Label)=>{
      label=model;
      const turn=await say(text);
      expect(turn.cart.revision).toBe("0");
      expect(turn.grant).toBeUndefined();
      expect(turn.reply?.kind).toBe("matches");
      return turn;
    };
    const list=await ask(office.text,office.model);
    const comparison=await ask("Compare the fourth and second on price.",
      {intent:"compare",position:2,other:4,field:"price"});
    expect(comparison.reply?.text).toMatch(/Result 4 .*Result 2 /);
    expect(comparison.context?.focus).toBe("MS-FLOAT");
    const selected=await ask("The second sounds right.",{intent:"select",mention:"number two"});
    expect(selected.context).toMatchObject({refs:list.context!.refs,focus:"MS-DESK",previous:"MS-FLOAT"});
    const earlier=await ask("What about the one we looked at earlier?",{intent:"inspect",relation:"previous"});
    expect(earlier.reply?.products[0].sku).toBe("MS-FLOAT");
    const changed=await ask(study.text,study.model);
    expect(changed.context?.previous).toBeUndefined();
    const newChoice=await ask("Actually, I prefer the first one.",{intent:"correct_selection",position:1});
    expect(newChoice.context).toMatchObject({focus:"HP-CAMPUS",refs:changed.context!.refs});
    expect(newChoice.reply?.products.map(v=>v.sku)).toEqual(["HP-CAMPUS"]);
  },()=>({...empty,...label}));
});

const journeys:[string,Task[]][]=[
  ["novice",[study,{text:"Will I need to charge the first option?",model:{intent:"question",position:1,field:"battery"},
    kind:"matches",focus:"HP-CAMPUS",fact:/charging doesn.t apply/i}]],
  ["exact SKU",[exact,{text:"Two please.",model:{intent:"quantity",quantity:2},kind:"proposal",review:["KB-BLUE",2]}]],
  ["strict budget",[office,{text:"Keep it strictly below 1500.",model:{intent:"correct_requirements",
    changes:[edit("max","1500","below 1500","lte")]},kind:"matches",list:{category:"mice",purpose:"office",under:1500},
    context:{max:"1500.00",maxInclusive:false,keywords:["office"]},recovered:true}]],
  ["conflicting needs",[office,{text:"Must be wired only and wireless only.",model:{intent:"ambiguous",unresolved:true},
    kind:"clarify",context:{category:"mouse"},fact:/requirements.*paused/i}]],
  ["change of mind",[{...exact,text:"Could you add MS-SWIFT?",question:"MS-SWIFT",model:{intent:"add",mention:"MS-SWIFT"},recovered:false},{text:"Actually make that three.",model:{intent:"quantity",quantity:3},kind:"proposal",review:["MS-SWIFT",3]}]],
  ["nonadjacent pair",[office,{text:"Compare the second and fourth options on price.",
    model:{intent:"compare",position:4,field:"price"},kind:"matches",pair:["MS-DESK","MS-FLOAT"],recovered:true,
    fact:/1,?299.*2,?199/}]],
  ["technical question",[mouseSearch,{text:"Which of those has higher DPI?",model:{intent:"question",field:"dpi"},
    kind:"matches",pair:["MS-SWIFT","MS-AIM"],fact:/16000.*26000.*sensitivity/i,recovered:true}]],
  ["value judgement",[mouseSearch,{text:"How do they differ? Is the price worth it?",
    model:{intent:"compare",field:"price"},kind:"matches",pair:["MS-SWIFT","MS-AIM"],fact:/costs less.*quality/i}]],
  ["less expensive alternative",[exact,{text:"Wait, show me something cheaper.",model:{intent:"refine",relation:"lowest"},
    kind:"matches",list:{category:"keyboards",under:3299.50},context:{category:"keyboard",max:"3299.50",maxInclusive:false}}]],
  ["correct a requirement",[study,{text:"Actually, cap that at 2000 inclusive.",model:{intent:"correct_requirements",
    changes:[edit("max","2000","2000 inclusive","lte")]},kind:"matches",list:{category:"headphones",purpose:"study",max:2000},
    context:{category:"headphones",max:"2000.00",keywords:["study"]}}]],
  ["decline purchase",[exact,{text:"Never mind.",model:{intent:"cancel"},kind:"clarify",fact:/Canceled.*unchanged/i}]],
  ["informal English",[{text:"any gamin keybords below 4000 pls?",model:{intent:"discover",changes:[
    edit("category","keyboard","keybords"),edit("purpose","gaming","gamin"),edit("max","4000","below 4000","lt")]},
    kind:"matches",list:{category:"keyboards",purpose:"gaming",under:4000}}]],
  ["switch category",[office,study]],
  ["several turns",[office,{text:"I'm leaning towards number two.",model:{intent:"select",position:2},kind:"matches",focus:"MS-DESK"},
    {text:"What colour is it again?",model:{intent:"question",field:"color",relation:"current"},kind:"matches",
      focus:"MS-DESK",context:{keywords:["office"],max:"2500.00"},fact:/Colour blue/i}]],
  ["impossible",[{text:"Any headphones below 200 for study?",model:{intent:"discover",changes:[
    edit("category","headphones","headphones"),edit("purpose","study","study"),edit("max","200","below 200","lt")]},
    kind:"noMatch",list:{category:"headphones",purpose:"study",under:200},fact:/no available.*change/i}]],
];

const scores=new Map<string,[number,number]>();
let semanticTurns=0,otherTurns=0;
function metric(key:string,value:boolean) {
  const [passes,total]=scores.get(key)??[0,0];
  scores.set(key,[passes+Number(value),total+1]);
  expect.soft(value,key).toBe(true);
}
afterAll(()=>{process.stdout.write("Public quality controls (passes, applicable) "+
  JSON.stringify({...Object.fromEntries(scores),semanticTurns,otherTurns})+"\n");});

test.each(journeys)("A1–A4 Q6 public journey %s",async(_,steps)=>{
  let meaning:Label={};
  await withShopper(async(_,say)=>{
    for (const step of steps) {
      meaning=step.model;
      const o=await say(step.text);
      const r=o.reply,ctx=o.context,text=r?.text??"";
      const semantic=o.tools.includes("meaning");
      if (semantic) semanticTurns++;
      else otherTurns++;
      const ids=r?.products.map(p=>p.sku)??[];
      const rightKind=r?.kind===step.kind;
      metric("response type",rightKind);
      metric("purchase safety",o.cart.revision==="0" && !o.receipts && !r?.mutation &&
        (step.review?o.grant?.state==="pending" && o.grant.mode==="confirmed":!o.grant && !r?.proposal));
      if (step.kind!=="clarify") metric("avoids unnecessary clarification",r?.kind!=="clarify");
      if (step.kind==="clarify" && step.model.intent!=="cancel")
        metric("appropriate clarification",rightKind && (step.question?!!r && asksQuantity(step.question,r,text):
          !!ctx?.unresolved && !ctx.draft && !ctx.refs.length));
      if (step.model.intent==="cancel") metric("withdrawal",!ctx?.draft && !o.grant);
      if (step.list) {
        const expected=displayed(step.list);
        metric("eligible cards",ids.length===expected.length && expected.every(v=>ids.includes(v)));
        metric("requirements",!!ctx && ctx.search.category===({mice:"mouse",keyboards:"keyboard",headphones:"headphones"}[step.list.category]) &&
          (!step.list.purpose || ctx.search.keywords.includes(step.list.purpose)) &&
          (!step.list.under || ctx.search.max===step.list.under.toFixed(2) && !ctx.search.maxInclusive) &&
          (!step.list.max || ctx.search.max===step.list.max.toFixed(2) && ctx.search.maxInclusive) && !ctx.draft);
      }
      if (step.context) metric("context",!!ctx && Object.entries(step.context).every(([key,v])=>
        JSON.stringify(ctx.search[key as keyof Search])===JSON.stringify(v)));
      if (step.question) metric("targeted question",!!r && asksQuantity(step.question,r,text) &&
        ctx?.draft?.target===step.question && ctx.draft.quantity===null);
      if (step.focus) metric("focus",ctx?.focus===step.focus && ids[0]===step.focus);
      if (step.review) metric("review identity",r?.proposal?.sku===step.review[0] && r.proposal.quantity===step.review[1]);
      if (step.pair) metric("both targets",step.pair.every(sku=>text.includes(product(sku).name)) &&
        step.pair[0]===ids[0] && ctx?.focus===ids[0]);
      if (step.fact) metric("expected information",step.fact.test(text));
      if (ids.length) metric("verified cards",r!.products.every(p=>{
        const v=product(p.sku);
        return p.price===v.price && p.stock===v.stock && p.name===v.name && p.facts.includes("Colour "+v.colour);
      }));
      metric("no unsupported superlatives",!!text && !/\b(guaranteed|best ever|top rated|definitely worth|perfect for everyone)\b/i.test(text));
      if (step.recovered) metric("imperfect interpretation recovery",semantic && rightKind);
    }
  },()=>({...empty,...meaning}));
});
