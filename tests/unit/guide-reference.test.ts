import {expect,test} from "vitest";
import {emptySearch,type Context,type Recommendation} from "@/domain/assistant";
import type {Interpretation} from "@/domain/guide-semantics";
import {diagnostic,diagnosticApproval,evidenceSchema} from "@/domain/guide-diagnostic";
import {comparisonRequest,resolveReference} from "@/domain/guide-reference";
import {inspectReference,readOnlySelection} from "@/domain/guide-selection";
import {empty,examples} from "../conversations/diagnostics";
import {plan} from "../conversations/pilot";
import {assessMeaning} from "../conversations/pilot-assessment";
import {reviewSearch} from "@/domain/requirement-fidelity";

const cards:Recommendation[]=["Signal 75","Orbit 75","Ledger Full"].map((name,i)=>({
  sku:["KB-SIGNAL","KB-BLUE","KB-FULL"][i],name,product:name,option:i===2?"black":"blue",
  stock:1,price:["2699.00","3299.50","1199.00"][i],revision:"1",variantId:String(i),
  connections:i===1?["Bluetooth"]:["USB"]}));
const ctx:Context={search:emptySearch,terms:cards,refs:cards.map(t=>t.sku),focus:"KB-SIGNAL",
  previous:"KB-FULL",inspected:"KB-BLUE"};
const pick={...empty,intent:"select" as const};
const resolve=(text:string,slots:Partial<Interpretation>,context=ctx)=>resolveReference(context,{...pick,...slots},text);

test("A1 A2 complete choices use only the requested visible position",()=>{
  for (const terms of [cards.slice(0,2),[...cards].reverse(),cards]) {
    const c={...ctx,terms,refs:terms.map(t=>t.sku),resultsUntil:Date.now()+60000};
    for (const phrase of ["I choose the second one.","My choice is the runner-up.","I prefer option two.",
      "My pick is the runner up!", "Actually, #2.", "I LIKE result number two!!", "The 2nd is my choice."])
      expect(readOnlySelection(phrase,c),phrase).toBe(terms[1].sku);
    expect(readOnlySelection("The first one is my choice.",c)).toBe(terms[0].sku);
    expect(readOnlySelection("Actually, the first one.",c)).toBe(terms[0].sku);
    for (const bad of [{...c,unresolved:true},{...c,terms:terms.slice(1)},{...c,refs:[]},
      {...c,resultsUntil:undefined},{...c,resultsUntil:1}])
      expect(readOnlySelection("I prefer option two.",bad)).toBeNull();
    expect(readOnlySelection("I choose option 5.",c)).toBeNull();
  }
});

test("A1 A3 only whole affirmative read-only choices take the selection path",()=>{
  for (const phrase of ["Not the second one.","The second one unless it is wired.","The second or third one.",
    "The second one but in black.","Is the second one wireless?","Show something cheaper than the second one.",
    "Add two of the second one.","I'll take the second one.","Compare the first and second.",
    "KB-SIGNAL and KB-FULL","I prefer the second KB-FULL","Actually, two please","2","Number",
    "If possible, option 2","I prefer two of the second","The first one?","The first one. Buy it.",
    "First, under 2000","I prefer option 2 and option 3","The runner-up looks good to me.","I prefer the 2st one."])
    expect(readOnlySelection(phrase,ctx),phrase).toBeUndefined();
});

test("A2 reconcile neutral labels only with independently grounded ranks",()=>{
  const phrase="The second sounds promising.";
  for (const mention of ["second choice","my selection","the preference",null])
    expect(resolve(phrase,{mention}).sku).toBe("KB-BLUE");
  for (const mention of ["first choice","my selection KB-FULL","the third","not my selection",
    "KB-INVENTED","the prior choice","white option","other product","first and second"])
    expect(resolve(phrase,{mention,position:2}).sku).toBeUndefined();
  expect(resolve("That sounds promising.",{mention:"my selection",position:2}).sku).toBeUndefined();
  expect(resolve(phrase,{mention:"my selection",position:1}).sku).toBeUndefined();
  expect(resolve(phrase,{mention:"my selection",intent:"add",quantity:2}).sku).toBeUndefined();
  expect(resolve(phrase,{mention:"my selection",unresolved:true}).sku).toBeUndefined();
  expect(resolve("I'll take the second one.",{position:2}).trace.outcome).toBe("clarify");
});

test("A1 A2 equivalent read-only ranks survive inspection and incidental history annotations",()=>{
  for (const terms of [cards.slice(0,2),[...cards].reverse()]) {
    const c={...ctx,refs:terms.map(t=>t.sku),terms,focus:terms[0].sku,inspected:terms[0].sku,previous:undefined};
    for (const mention of ["2nd","the second result","option two","#2",null]) {
      for (const position of [2,null]) {
        const r=resolve("The runner up looks good.",{position,mention,relation:"previous"},c);
        expect(r.sku).toBe(terms[1].sku);
        expect(r.trace.normalized).toBe(true);
      }
    }
    expect(resolve("Actually, I prefer the first one.",{intent:"correct_selection",mention:"option 1"},
      {...c,focus:terms[1].sku}).sku).toBe(terms[0].sku);
    expect(resolve("My preference is the second.",{mention:terms[1].sku,position:2},c).sku).toBe(terms[1].sku);
    expect(resolve("My preference is the second.",{mention:terms[0].sku,position:2},c).sku).toBeUndefined();
    for (const text of ["I prefer the second one.","Let's go with option two."])
      expect(inspectReference(text,c)).toBe(terms[1].sku);
  }
});

test("A2 A3 extra metadata cannot invent ranks, override contradictions or authorize shopping",()=>{
  for (const mention of ["#1","second or first","second fabricated model","KB-UNKNOWN","blue second","not second"]) {
    expect(resolve("I prefer the second.",{mention,position:2}).sku).toBeUndefined();
  }
  expect(resolve("I like it.",{position:2,mention:"second"}).sku).toBeUndefined();
  expect(resolve("The runner-up.",{position:2,mention:"second",relation:"previous"}).sku).toBeUndefined();
  expect(resolve("The runner-up.",{mention:"second",intent:"add",quantity:1}).sku).toBeUndefined();
  expect(resolve("The runner-up.",{mention:"second"},{...ctx,unresolved:true}).sku).toBeUndefined();
  expect(resolve("The runner-up.",{mention:"second"},{search:emptySearch,refs:[]}).sku).toBeUndefined();
  expect(resolve("The runner-up.",{mention:"second",changes:examples[0][1].changes}).sku).toBeUndefined();
  expect(resolve("The earlier one.",{relation:"previous"}).sku).toBe("KB-FULL");
  expect(resolve("Does that come in black?",{intent:"question",field:"color",attribute:"black"}).sku).toBe("KB-SIGNAL");
  const tied=cards.map(t=>({...t,price:"1100.00"}));
  expect(resolve("Is the cheaper one suitable for gaming?",{intent:"question",field:"unsupported",relation:"lowest"},
    {...ctx,terms:tied}).sku).toBeUndefined();
});

test("A2 the other displayed item needs exactly one alternative to a visible focus",()=>{
  const pair={...ctx,terms:cards.slice(0,2),refs:ctx.refs.slice(0,2),inspected:undefined};
  expect(inspectReference("Show me the other one.",pair)).toBe("KB-BLUE");
  for (const c of [ctx,{...pair,focus:undefined},{...pair,focus:"KB-FULL"}])
    expect(inspectReference("Show me the other one.",c)).toBeNull();
});

test("A2 consistent redundant selectors bind to the same visible card",()=>{
  for (const ordinal of ["runner-up","second","option two","#2","2nd"]) {
    for (const position of [null,2]) for (const relation of [null,"current"] as const) {
      const result=resolve("My wireless choice is the "+ordinal,{position,relation,mention:ordinal,attribute:"wireless"});
      expect(result.sku).toBe("KB-BLUE");
      expect(result.trace).toMatchObject({normalized:true,mention:"ordinal",position:2});
    }
  }
});

test.each<[string,Partial<Interpretation>,string]>([
  ["Show me the last result",{relation:"last",position:3},"KB-FULL"],
  ["the cheapest item",{relation:"lowest"},"KB-FULL"],
  ["the most expensive one",{relation:"highest"},"KB-BLUE"],
  ["the one near 2700",{relation:"near",amount:2700},"KB-SIGNAL"],
  ["the earlier selection",{relation:"previous"},"KB-FULL"],
  ["the inspected item",{relation:"current"},"KB-BLUE"],
  ["what are its switches?",{intent:"question",field:"switches"},"KB-SIGNAL"],
  ["is the first wireless?",{intent:"question",position:1,field:"connections",attribute:"wireless"},"KB-SIGNAL"],
  ["that second Orbit 75",{position:2,mention:"Orbit 75",field:"price"},"KB-BLUE"],
  ["actually the second",{intent:"correct_selection",position:2},"KB-BLUE"],
])("A2 grounded reference %s",(text,slots,sku)=>expect(resolve(text,slots).sku).toBe(sku));

test.each<[string,Partial<Interpretation>]>([
  ["first or second",{position:1}],["first and second",{position:2}],["not the second",{position:2}],
  ["result four",{position:4}],["first",{position:2}],["lovely choice",{position:2}],
  ["the second Signal 75",{position:2}],["second KB-SIGNAL",{position:2,mention:"KB-SIGNAL"}],
  ["second KB-UNKNOWN",{position:2}],["second",{mention:"Orbit 75",position:2}],
  ["the blue one",{attribute:"blue"}],["second",{position:2,quantity:1}],
  ["runner-up",{position:2,other:1}],["first",{position:1,relation:"previous"}],
  ["second",{position:2,attribute:"blue"}],["second",{position:2,amount:3299}],
  ["the first inspected item",{position:1}],["the current second item",{position:2}],
  ["first and third",{intent:"compare",position:1,other:2,field:"price"}],
  ["compare the prices",{intent:"compare",position:1,other:2,field:"price"}],
])("A2 A3 conflicting or ungrounded %s",(text,slots)=>expect(resolve(text,slots).sku).toBeUndefined());

test("A2 comparisons require two supported displayed targets",()=>{
  const result=resolve("compare the third and first on price",{intent:"compare",position:3,other:1,field:"price"});
  expect([result.sku,result.other]).toEqual(["KB-FULL","KB-SIGNAL"]);
});

test("A2 comparison operands are shopper-bound across reordered lists and noisy slots",()=>{
  const reversed={...ctx,terms:[...cards].reverse(),refs:[...ctx.refs].reverse()};
  for (const c of [ctx,reversed]) {
    for (const position of [1,2,null]) for (const other of [1,2,null]) {
      const r=resolve("Contrast number one and two",{intent:"compare",position,other},c);
      if (position!==null && position===other) expect(r.sku).toBeUndefined();
      else expect([r.sku,r.other]).toEqual(c.refs.slice(0,2));
    }
  }
  for (const [text,extra] of [
    ["Compare Orbit 75 with the first result",{mention:"Orbit 75"}],
    ["Compare KB-BLUE to KB-SIGNAL",{mention:"KB-BLUE"}],
    ["the wireless one versus the first",{attribute:"wireless"}],
    ["the inspected item and the current item",{relation:"current"}],
    ["the runner-up vs first",{mention:"runner-up"}],
  ] as const) {
    const r=resolve(text,{intent:"compare",...extra});
    expect([r.sku,r.other],text).toEqual(["KB-BLUE","KB-SIGNAL"]);
  }
  for (const text of ["Compare these two","the second vs fourth","first versus first",
    "compare first and second and third","compare the second Ledger Full against first",
    "compare the first with KB-UNKNOWN","first and not second","first and the blue one"]) {
    expect(resolve(text,{intent:"compare",position:1,other:2}).sku,text).toBeUndefined();
  }
  expect(resolve("first and second",{intent:"compare",attribute:"black"}).sku).toBeUndefined();
  expect(resolve("first and second",{intent:"compare",relation:"previous"}).sku).toBeUndefined();
  expect(resolve("first and second",{intent:"compare"},{...ctx,unresolved:true}).sku).toBeUndefined();
  expect(resolve("first and second",{intent:"compare"},{...ctx,refs:reversed.refs}).trace.reason).toBe("snapshot");
});

test("A2 implicit pairs need exactly two results, and a numeric question cannot change topics",()=>{
  const pair={...ctx,terms:cards.slice(0,2),refs:ctx.refs.slice(0,2)};
  for (const text of ["Compare these two.", "How do they differ?", "Which is lighter for gaming?"]) {
    const interpretation=comparisonRequest({...empty,intent:"compare"},text);
    const r=resolveReference(pair,interpretation,text);
    expect([r.sku,r.other]).toEqual(pair.refs);
    expect(resolveReference(ctx,interpretation,text).sku).toBeUndefined();
    if (text.includes("lighter")) expect(interpretation.field).toBe("weight");
  }
  const prompt="What makes the more expensive one better?";
  const premium=resolve(prompt,{intent:"compare",relation:"highest"},pair);
  expect([premium.sku,premium.other]).toEqual(["KB-BLUE","KB-SIGNAL"]);
  const question="Which of those has higher DPI?";
  const wrong=comparisonRequest({...empty,intent:"question",field:"price"},question);
  expect(resolveReference(pair,wrong,question).sku).toBeUndefined();
  expect(resolve("compare the first and second",{intent:"compare",quantity:1},pair).sku).toBeUndefined();
});

test("A2 sibling identities never become implicit displayed ranks or exact family choices",()=>{
  const c={...ctx,alternatives:[{...cards[1],sku:"KB-BLACK",option:"black"}]};
  expect(resolve("Orbit 75",{mention:"Orbit 75"},c).family).toBe("Orbit 75");
  expect(resolve("KB-BLACK",{mention:"KB-BLACK"},c).sku).toBe("KB-BLACK");
  expect(resolve("second KB-BLACK",{position:2,mention:"KB-BLACK"},c).sku).toBeUndefined();
  expect(resolve("second",{position:2},{...ctx,unresolved:true}).trace.reason).toBe("unresolved");
  expect(resolve("second",{position:2},{...ctx,refs:[...ctx.refs].reverse()}).trace.outcome).toBe("stale");
});

test("Q2 Q6 classify optional evidence and separate raw fields from effective meaning",()=>{
  const [text,label]=examples[0],m={...label,field:"price" as const};
  const observed=diagnostic(m,emptySearch,reviewSearch({...ctx,search:emptySearch},m,text));
  expect(assessMeaning(label,observed,plan("N01")[0])).toMatchObject({model:"passed",effective:"passed",rawField:"failed"});
  expect(diagnosticApproval).not.toBe("public-six-v2");
  const slots={...pick,mention:"private-name",other:2,quantity:731,amount:98123,relation:"last" as const};
  const evidence=diagnostic(slots,emptySearch,undefined,resolve("private-name",slots).trace);
  expect(evidence).toMatchObject({amount:"unexpected",quantity:"unexpected",other:2,relation:"last",hasMention:true,
    reference:{outcome:"clarify",reason:"quantity"}});
  expect(JSON.stringify(evidence)).not.toMatch(/private-name|731|98123/);
  expect(evidenceSchema.safeParse({...evidence,reference:{...evidence?.reference,source:"x"}}).success).toBe(false);
  const choice=examples[1][1],step=plan("N01")[1];
  const normalized=observed!.effective!;
  const withoutTrace=diagnostic(choice,normalized);
  expect(assessMeaning(choice,withoutTrace,step)).toMatchObject({reference:"untested"});
  const conflict=resolve("first",choice).trace;
  expect(assessMeaning(choice,diagnostic(choice,normalized,undefined,conflict),step))
    .toMatchObject({reference:"failed",effective:"passed"});
});
