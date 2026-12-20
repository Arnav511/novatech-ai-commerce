import {expect,test} from "vitest";
import {emptySearch,contextSchema,type Context} from "@/domain/assistant";
import {adjustment} from "@/domain/shopping-adjustments";
import {education,expertise} from "@/domain/guide-expertise";
import {packet} from "@/domain/guide-semantics";
import {interpret} from "@/domain/guide-intent";
import {reviewSearch} from "@/domain/requirement-fidelity";
import {edit,empty} from "../conversations/diagnostics";

const c:Context={search:{...emptySearch,category:"mouse",keywords:["gaming"],max:"6000.00",maxInclusive:false},refs:[]};
test.each([
  ["My budget is ₹3,000.",null,"3000.00",true],
  ["I can spend ₹500 more.",null,"6500.00",false],
  ["Raise my budget by ₹0.01",null,"6000.01",false],
  ["Lower it by 100.9",null,"5899.10",false],
  ["Actually make it ₹4,000.",null,"4000.00",true],
  ["Under ₹2,000.",null,"2000.00",false],
  ["At most ₹2,000.",null,"2000.00",true],
  ["At least 1200.55","1200.55","6000.00",false],
  ["Between ₹1,500 and ₹3,000.","1500.00","3000.00",true],
  ["Forget the budget.",null,null,true],
])("A1 integer paise and inheritance: %s",(message,min,max,maxInclusive)=>{
  expect(adjustment(String(message),c)).toMatchObject({search:{keywords:["gaming"],min,max,maxInclusive}});
});
test.each(["Between 4000 and 2000","At least ₹6,000","Reduce that by 7500","Under 0",
  "My budget is ₹12345678","I can spend another 0.005","Increase it by 10%","Double my budget",
  "Under ₹-45","Under ₹2,30","My budget is 2000 or 3000"])("A1 pause on ambiguous or invalid prices: %s",text=>{
  expect(adjustment(text,c)).toEqual({issue:"budget"});
});
test("A1 no speculative arithmetic or unapproved disclosure",()=>{
  expect(adjustment("I can spend another ₹300",{search:emptySearch,refs:[]})).toEqual({issue:"budget"});
  expect(adjustment("Is it worth ₹500 more?",c)).toBeUndefined();
  const edit=adjustment("Weight first, then price",c);
  const next=contextSchema.parse({...c,...edit});
  expect(next.preferences?.priorities).toEqual(["weight","price"]);
  expect(packet("show more",next)).toEqual(packet("show more",c));
  expect(contextSchema.parse(c)).toEqual(c);
});
test.each([
  ["Very light please","weight","55","light"],
  ["Lots of buttons","buttons","6","buttons"],
  ["Faster sensitivity","dpi","26000","sensitivity"],
  ["Long lasting battery","battery","60","battery"],
  ["I can spend another ₹500","max","500","₹500"],
  ["My budget is 4000","max","400","4000"],
] as const)("A1 no numeric invention from %s",(text,key,value,source)=>{
  expect(reviewSearch(c,{...empty,intent:"refine",changes:[edit(key,value,source,"lte")]},text).search).toBeUndefined();
});
test("A2 eight concept routes are independent of products",()=>{
  expect(Object.keys(expertise)).toHaveLength(8);
  for (const topic of ["DPI","mouse weight","connectivity","programmable buttons","keyboard layout","keyboard switch types","active noise cancellation","battery life"])
    expect(education("Explain "+topic+".")?.length).toBeGreaterThan(60);
  expect(education("Does higher DPI make me more accurate?")).toContain("accuracy");
  expect(education("What is polling rate?")).toMatch(/don’t have/);
  expect(education("What is the DPI of the second mouse?")).toBeUndefined();
  expect(education("What is DPI? Add one mouse.")).toBeUndefined();
});

test("A1 a soft number is not an exclusion, and a price question is not a cap",()=>{
  expect(interpret("mice preferably under 60 g").search.conditions).toMatchObject([{strength:"preferred",values:["60"]}]);
  for (const text of ["Is the price 1200?","My minimum is 1200","I might spend 1200 more","My budget is 1200 exclusive"])
    expect(reviewSearch(c,{...empty,intent:"refine",changes:[edit("max","1200","1200","lte")]},text).search).toBeUndefined();
  const search=reviewSearch({search:{...emptySearch,max:"1250.55"},refs:[]},
    {...empty,intent:"discover",changes:[edit("category","mouse","mice")]},"mice").search;
  expect(search).toMatchObject({max:"1250.55",category:"mouse"});
});

test("A1 switching categories keeps only explicit global directions, reset preserves hard filters",()=>{
  const local=adjustment("I always prefer lower price and lower weight",c);
  const next=contextSchema.parse({...c,...local});
  expect(adjustment("I want headphones",next)).toMatchObject({
    search:{category:"headphones",keywords:[],max:null},preferences:{directions:["price"],globalPrice:true},
  });
  expect(adjustment("Reset my preferences",next)).toEqual({search:c.search});
});
