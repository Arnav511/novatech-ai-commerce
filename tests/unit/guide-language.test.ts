import {expect,test,vi} from "vitest";
import {emptySearch,type Context} from "@/domain/assistant";
import {recognize} from "@/domain/guide-actions";
import {languageInput,resolveMeaning,type Meaning} from "@/domain/guide-language";
import {simulatedMeaning} from "@/services/assistant/simulated-language";
import {checkSize,payload} from "@/services/assistant/provider";

vi.mock("server-only",()=>({}));
const terms=["2699.00","3299.50","3549.00"].map((price,i)=>({
  price,sku:"SKU-"+i,variantId:"id-"+i,revision:"1",stock:1,option:["blue","blue","white"][i],
  name:["Signal 75","Orbit 75","Wave 80"][i],product:String(i),
}));
const ctx:Context={search:emptySearch,terms,refs:terms.map(t=>t.sku),focus:"SKU-2",previous:"SKU-0"};
function route(message:string,overrides:Partial<Meaning>={},context=ctx) {
  const input=languageInput(message,context)!;
  return resolveMeaning(input,{...simulatedMeaning(input),...overrides},context);
}

test("A1–A2 contextual vocabulary is bounded, tool-free and cannot carry identity or permission",()=>{
  const input=languageInput("I prefer Orbit",ctx)!;
  const request=payload({intent:null,language:input});
  expect(request.tools).toEqual([]);
  const encoded=JSON.stringify(request);
  expect(encoded).not.toMatch(/Orbit|SKU-|id-0|2699/);
  expect(()=>checkSize(encoded)).not.toThrow();
  for (const unsafe of ["please contact me@example.net","keyboards 123456789","secret-123","put ".repeat(33)])
    expect(languageInput(unsafe,ctx)).toBeUndefined();
  expect(()=>resolveMeaning(input,{...simulatedMeaning(input),approved:true},ctx)).toThrow();
  expect(route("I prefer Orbit",{position:1}).kind).toBe("clarify");
  expect(route("How much is it?",{field:"stock"}).kind).toBe("clarify");
  expect(route("the white one",{intent:"select",attribute:null}).kind).toBe("clarify");
});

test("A1–A2 comparative and approximate prices require a unique supported result",()=>{
  expect(route("around 3300")).toMatchObject({target:"SKU-1"});
  expect(route("the priciest option")).toMatchObject({target:"SKU-2"});
  expect(route("the earlier one")).toMatchObject({target:"SKU-0"});
  expect(route("approximately 3000").kind).toBe("clarify");
  expect(route("near 3300",{amount:2700}).kind).toBe("clarify");
  expect(route("number 5").kind).toBe("clarify");
  expect(route("the first and third").kind).toBe("clarify");
  expect(route("highest priced",{}, {...ctx,terms:terms.map(t=>({...t,price:"399.00"}))}).kind).toBe("clarify");
});

test("A1 every permutation binds positions to the displayed snapshot independent of price",()=>{
  for (const [i,word] of ["first","second","third"].entries()) {
    for (const order of [[0,1,2],[1,2,0],[2,0,1],[1,0,2],[2,1,0],[0,2,1]]) {
      const rows=order.map(n=>terms[n]);
      const snapshot={...ctx,terms:rows,refs:rows.map(t=>t.sku)};
      expect(route("I like the "+word+" option",{},snapshot)).toEqual({kind:"focus",target:"SKU-"+order[i]});
      expect(route("the last one",{},snapshot)).toMatchObject({target:"SKU-"+order[2]});
    }
  }
});

test("A3 A4 a classifier cannot turn sentiment, interruptions or competing quantities into an addition",()=>{
  const draft={...ctx,draft:{kind:"add" as const,origin:"x",target:"SKU-1",quantity:2,until:500,cartRevision:"0"}};
  expect(route("I like the second one",{intent:"add"},draft).kind).toBe("clarify");
  expect(route("Add two three",{quantity:2},draft).kind).toBe("clarify");
  for (const text of ["never add two","maybe put two","if available add two",'"add two"',"forget it","do not add two"]) {
    expect(languageInput(text,ctx)).toBeUndefined();
    expect(recognize(text,ctx.refs)).toBeUndefined();
  }
  for (const text of ["I prefer the first","two units","Add it","quantity two please"])
    expect(recognize(text,ctx.refs)).toBeUndefined();
});

test("A3 ordinal and price numbers cannot stand in for quantity",()=>{
  for (const text of ["Add number two","put result 2 in my cart","add option two"]) {
    expect(route(text)).toEqual({kind:"draft",target:"SKU-1",quantity:null});
    expect(route(text,{quantity:2}).kind).toBe("clarify");
  }
  expect(route("add the last one")).toEqual({kind:"draft",target:"SKU-2",quantity:null});
  expect(route("add one of option two")).toEqual({kind:"draft",target:"SKU-1",quantity:1});
  expect(route("add the one near 3300").kind).toBe("clarify");
  expect(route("add option eleven").kind).toBe("clarify");
});
