import {randomBytes} from "node:crypto";
import {afterAll,beforeAll,expect,test,vi} from "vitest";
import {edit,empty} from "./diagnostics";
import {start,close,withShopper} from "./offline";
import type {Interpretation} from "@/domain/guide-semantics";
import {reviewSearch} from "@/domain/requirement-fidelity";
import {emptySearch} from "@/domain/assistant";

vi.mock("server-only",()=>({}));
beforeAll(async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  await start();
});
afterAll(async()=>{await close();vi.unstubAllEnvs();});

const mice="gaming mice up to 6000";
const refine=(...changes:Interpretation["changes"]):Interpretation=>({...empty,intent:"refine",changes});
const context={search:{...emptySearch,category:"mouse" as const,max:"6000.00",keywords:["gaming"]},refs:[]};

test.each(["55","70"])("A1 never invent a %s gram requirement",async grams=>{
  const label=refine(edit("weight",grams,"heavy","lt"));
  const text="I don't like heavy mice.";
  expect(reviewSearch(context,label,text).search?.conditions.some(c=>c.code==="weight")).not.toBe(true);
  await withShopper(async(_,say)=>{
    await say(mice);
    const r=await say(text);
    expect(r.context?.search.conditions).toEqual([]);
    expect(r.context?.refs).toEqual(["MS-AIM","MS-SWIFT"]);
    expect(r.cart.revision).toBe("0");
  },()=>label);
});

test("A1 relative budget is a delta, never a replacement",async()=>{
  await withShopper(async(_,say)=>{
    await say(mice);
    expect((await say("Actually I can spend another ₹500.")).context?.search.max).toBe("6500.00");
    expect((await say("Reduce that by ₹250.25.")).context?.search.max).toBe("6249.75");
  },()=>refine(edit("max","500","₹500","lte")));
});

test("A1 withdraw a preferred colour without knowing its strength",async()=>{
  await withShopper(async(_,say)=>{
    await say(mice+" preferably white");
    const r=await say("Forget the colour requirement.");
    expect(r.context?.search.conditions).toEqual([]);
    expect(r.context?.refs).toEqual(["MS-SWIFT","MS-AIM"]);
  },()=>refine(edit("color","","colour","drop")));
});

test("A1 category switch clears the prior selection and its scope",async()=>{
  await withShopper(async(_,say)=>{
    await say(mice);
    await say("the first one");
    const r=await say("Now I need headphones.");
    expect(r.context?.search).toMatchObject({category:"headphones",keywords:[],max:null});
    expect(r.context?.refs).not.toContain("MS-SWIFT");
    expect(r.context?.focus).toBeUndefined();
  },()=>({...empty,intent:"discover",changes:[edit("category","headphones","headphones")]}));
});

test("A1 a Bluetooth bonus includes wired alternatives",async()=>{
  await withShopper(async(_,say)=>{
    // Keep the wired control within the five-card window, even after
    // Bluetooth alternatives move ahead of it.
    await say("office mice under 2500");
    const r=await say("Bluetooth is a bonus.");
    expect(r.context?.search.conditions).toContainEqual(expect.objectContaining({code:"connections",strength:"preferred"}));
    expect(r.context?.refs).toContain("MS-NOTE");
  },()=>refine({...edit("connections","Bluetooth","Bluetooth"),strength:"preferred"}));
});

test("A2 Q5 explain a concept independently of focus",async()=>{
  await withShopper(async(_,say)=>{
    await say(mice);
    await say("the first one");
    const r=await say("What is DPI?");
    expect([r.counts,r.generations]).toEqual([0,0]);
    expect(r.reply?.text).toMatch(/sensitivity/i);
    expect(r.reply?.products).toEqual([]);
    expect(r.context?.focus).toBe("MS-SWIFT");
  },()=>({...empty,intent:"question",field:"dpi"}));
});

test("A1 A2 cheaper alternative rechecks the selected anchor and respects gaming",async()=>{
  await withShopper(async(_,say)=>{
    await say(mice);
    await say("I choose the runner-up.");
    const r=await say("Show me something cheaper.");
    expect(r.context?.refs).toEqual(["MS-SWIFT"]);
    expect(r.context?.search).toMatchObject({keywords:["gaming"],max:"5899.00",maxInclusive:false});
    expect(r.reply?.text).toMatch(/₹3,600.00/);
    expect(r.cart.revision).toBe("0");
    expect(r.grant).toBeUndefined();
  },()=>({...empty,intent:"refine",relation:"lowest"}));
});

test("A1 A2 value depends on verified priorities, not price",async()=>{
  await withShopper(async(_,say)=>{
    const first=await say(mice);
    expect(first.context?.refs).toEqual(["MS-SWIFT","MS-AIM"]);
    expect(first.reply?.advice).toMatchObject({sku:"MS-SWIFT",reason:expect.stringMatching(/gaming.*costs less than Aim 54/)});
    expect(first.reply?.products[0]).not.toHaveProperty("evidence");
    const general=await say("Is the expensive one worth it?");
    expect(general.reply?.text).toMatch(/₹3,600\.00.*Aim 54 is 6 g lighter.*keep the savings/);
    const lighter=await say("Weight first, then price.");
    expect(lighter.context?.refs).toEqual(["MS-AIM","MS-SWIFT"]);
    expect(lighter.reply?.advice).toMatchObject({sku:"MS-AIM",reason:expect.stringContaining("54 g"),
      tradeoff:expect.stringContaining("₹3,600.00")});
    const value=await say("What do I get for the extra money?");
    expect(value.reply?.text).toMatch(/6 g lighter.*only if.*lower weight/);
    const question=await say("What is the DPI of the second mouse?");
    expect(question.reply?.text).toMatch(/Result 2 .*Swift 60.*DPI 16000/);
    expect(question.context?.focus).toBe("MS-SWIFT");
    expect(question.cart.revision).toBe("0");
    expect(question.grant).toBeUndefined();
  });
});

test("A1 A3 a semantic adjective cannot set a weight limit or authorize an addition",async()=>{
  await withShopper(async(_,say)=>{
    await say(mice);
    await say("The first one");
    const answer=await say("Something featherlight for long sessions, please.");
    expect(answer.tools).toContain("meaning");
    expect(answer.context).toMatchObject({unresolved:true,refs:[],search:{conditions:[]}});
    expect(answer.context?.focus).toBeUndefined();
    expect(answer.reply).toMatchObject({kind:"clarify",products:[]});
    expect(answer.grant).toBeUndefined();
    expect(answer.cart.revision).toBe("0");
  },()=>refine(edit("weight","55","featherlight","lt")));
});

test("A1 change several preferences, preserve a hard price and switch scopes",async()=>{
  await withShopper(async(_,say)=>{
    await say(mice);
    const combined=await say("I prefer lower weight and more programmable buttons.");
    expect(combined.context?.preferences?.directions).toEqual(["weight","buttons"]);
    const color=await say("White is a must.");
    expect(color.context?.refs).toEqual(["MS-AIM"]);
    const relaxed=await say("White is optional.");
    expect(relaxed.context?.refs).toEqual(["MS-AIM","MS-SWIFT"]);
    expect(relaxed.context?.search.conditions).toEqual([{code:"color",values:["white"],operator:"eq",strength:"preferred"}]);
    const replaced=await say("Black instead");
    expect(replaced.context?.refs).toEqual(["MS-SWIFT"]);
    const reset=await say("Remove my color restriction");
    expect(reset.context?.search.conditions).toEqual([]);
    const bound=await say("Below ₹5,899");
    expect(bound.context?.refs).toEqual(["MS-SWIFT"]);
    expect((await say("I can spend ₹0.01 more")).context?.refs).toEqual(["MS-AIM","MS-SWIFT"]);
    const changed=await say("Switch to headphones with the same budget.");
    expect(changed.context?.search).toMatchObject({category:"headphones",max:"5899.01",maxInclusive:false,keywords:[],conditions:[]});
    expect(changed.context?.preferences).toBeUndefined();
    expect(changed.cart.revision).toBe("0");
  });
});

test("A1 mandatory features survive requests to save money or change a preference",async()=>{
  await withShopper(async(_,say)=>{
    await say("gaming mice with receiver under 6000");
    const result=await say("Can I save money without losing what I need?");
    expect(result.reply).toMatchObject({kind:"noMatch",products:[],text:expect.stringMatching(/receiver.*requirement/i)});
    expect(result.context?.search.conditions).toContainEqual(expect.objectContaining({code:"connections",values:["receiver"],strength:"required"}));
    const recovered=await say("Forget the connectivity requirement.");
    expect(recovered.context?.refs).toEqual(["MS-SWIFT"]);
    expect(recovered.cart.count).toBe(0);
  });
});

test("A1 A2 unknown and inapplicable values never supply battery claims",async()=>{
  await withShopper(async(_,say)=>{
    await say("commuting headphones under 2500");
    const soft=await say("I prefer longer battery life");
    expect(soft.reply?.advice).toMatchObject({sku:"HP-LITE",tradeoff:expect.stringMatching(/unknown/)});
    const hard=await say("at least 1 hours");
    expect(hard.reply?.kind).toBe("noMatch");
    expect(hard.reply?.text).toMatch(/unknown/);
    expect(hard.context?.refs).toEqual([]);
    await say("Start over");
    await say("study headphones under 1000");
    const wired=await say("Longer battery life");
    expect(wired.reply?.advice).toMatchObject({sku:"HP-CAMPUS",tradeoff:expect.stringMatching(/inapplicable/)});
    expect(wired.cart.revision).toBe("0");
  });
});

test.each(["price","stock","revision","expiry"] as const)("A2 do not use a changed %s anchor",async field=>{
  await withShopper(async(_,say,age)=>{
    await say(mice+" preferably white");
    await say("The first one");
    await age(field);
    const changed=await say("Find a cheaper alternative");
    expect(changed.reply).toMatchObject({kind:"clarify",products:[]});
    expect(changed.context?.focus).toBeUndefined();
    expect(changed.cart.revision).toBe("0");
  });
});

test("A1 A3 A4 ambiguity, declining, budget clarification and fresh search",async()=>{
  await withShopper(async(_,say)=>{
    await say("gaming mice");
    expect((await say("Show me something cheaper")).reply?.kind).toBe("clarify");
    const request=await say("I can spend another ₹500.");
    expect(request.context).toMatchObject({unresolved:true,issue:"budget",refs:[]});
    const fixed=await say("My budget is ₹3,000");
    expect(fixed.context?.refs).toEqual(["MS-SWIFT"]);
    const blocked=await say("Between ₹4,000 and ₹3,000");
    expect(blocked.context).toMatchObject({refs:[],unresolved:true});
    await say("At most 6000");
    await say("The second one");
    const decline=await say("I'll keep my current mouse.");
    expect(decline.reply?.text).toContain("unchanged");
    expect(decline.context?.focus).toBeUndefined();
    expect(decline.grant).toBeUndefined();
    expect(decline.receipts).toBe(0);
    expect(decline.cart.revision).toBe("0");
  });
});
