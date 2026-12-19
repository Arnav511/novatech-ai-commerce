import {expect,test} from "vitest";
import {emptySearch,type Context,type Recommendation} from "@/domain/assistant";
import type {Interpretation} from "@/domain/guide-semantics";
import {diagnostic,diagnosticApproval,evidenceSchema} from "@/domain/guide-diagnostic";
import {comparisonRequest,resolveReference} from "@/domain/guide-reference";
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
