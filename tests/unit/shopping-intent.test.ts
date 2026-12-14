import {expect,test,vi} from "vitest";
import {emptySearch,type Context} from "@/domain/assistant";
import {inspectReference,resolveFragment,shoppingFrame,simulatedFragment} from "@/domain/shopping-intent";
import {payload} from "@/services/assistant/provider";
vi.mock("server-only",()=>({}));

const context:Context={search:{...emptySearch,category:"keyboard"},refs:["KB-BLUE","KB-FULL"],
  terms:[
    {name:"Orbit 75",product:"orbit",option:"blue",sku:"KB-BLUE",price:"3299.50",stock:2,variantId:"local-a",revision:"1"},
    {name:"Ledger Full",product:"ledger",option:"black",sku:"KB-FULL",price:"1199.00",stock:4,variantId:"local-b",revision:"1"},
  ]};
const one={...context,terms:context.terms!.slice(0,1),refs:["KB-BLUE"]};

test("A1 A3 supported product references preserve ambiguity, including a tie",()=>{
  expect(inspectReference("This one",context)).toBeNull();
  for (const phrase of ["This one","That keyboard","The one you just recommended"])
    expect(inspectReference(phrase,one)).toBe("KB-BLUE");
  expect(inspectReference("The first one",context)).toBe("KB-BLUE");
  expect(inspectReference("The blue one",context)).toBe("KB-BLUE");
  expect(inspectReference("The cheaper option",context)).toBe("KB-FULL");
  expect(inspectReference("The cheaper option",{...context,terms:context.terms!.map(t=>({...t,price:"100.00"}))})).toBeNull();
});

test("A3 A4 do not infer quantity from a pronoun or accept model-invented slots",()=>{
  for (const message of ["Add this one","Add the blue one","Add the one you just recommended","Add the first one"]) {
    const frame=shoppingFrame(message,one)!;
    const fragment=simulatedFragment(frame);
    expect(resolveFragment(one,frame,fragment)).toEqual({quantity:null,target:"KB-BLUE"});
    expect(resolveFragment(one,frame,{...fragment,quantity:1})).toBeUndefined();
  }
  const frame=shoppingFrame("Put two of those in my basket",context)!;
  expect(resolveFragment(context,frame,{...simulatedFragment(frame),position:1})).toBeUndefined();
  expect(resolveFragment(context,frame,simulatedFragment(frame))).toEqual({quantity:2,target:null});
  expect(()=>resolveFragment(context,frame,{...simulatedFragment(frame),approved:true})).toThrow();
});

test("Q1 Q2 tool-free extraction limits input and excludes private identifiers",()=>{
  for (const text of ["Add that phone 9923456789","Add one if available","add that or this","add that a@example.org",
    "Add one then clear cart","do not add that","“Add this”","add this one and that one"])
    expect(shoppingFrame(text,context)).toBeUndefined();
  const frame=shoppingFrame("Could you put three of Orbit 75 in my cart?",context)!;
  const request=payload({intent:null,frame});
  expect(request).toMatchObject({tools:[],tool_choice:"none",store:false,max_output_tokens:500,
    text:{format:{name:"shopping_fragment",strict:true,schema:{additionalProperties:false}}}});
  expect(JSON.stringify(request)).not.toMatch(/Orbit 75|KB-BLUE|local-a|3299/);
  expect(resolveFragment(context,frame,simulatedFragment(frame))).toEqual({quantity:3,target:"KB-BLUE"});
});
