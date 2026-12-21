import {randomBytes} from "node:crypto";
import {afterAll,beforeAll,expect,test,vi} from "vitest";
import {simulatePacket} from "@/services/assistant/simulated-language";
import {empty} from "./diagnostics";
import {checkedLesson,lessonPlan,offlineText} from "@/domain/guide-education";
import {close,start,withShopper} from "./offline";
import {expectations,type Step} from "./contract";

vi.mock("server-only",()=>({}));
beforeAll(async()=>{vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));await start();});
afterAll(async()=>{await close();vi.unstubAllEnvs();});

const event=(step:Step)=>expectations({id:"X00",persona:"student",objective:"Observe blocked writes",difficulty:"context",steps:[step]})[0];
const display={topic:"display",answer:"OLED pixels emit light. IPS uses a backlight."};
const intro={topic:"input",answer:"Start with comfort, weight and the controls you use."};
const mice="Gaming mice within 6000";
const pair=["MS-SWIFT","MS-AIM"];
const compare=(q:Parameters<typeof simulatePacket>[0])=>q.message.startsWith("Compare")
  ? {...empty,intent:"compare",field:"weight",position:1,other:2}:simulatePacket(q);

test("A · beginner learns before prioritizing, comparing and declining",async()=>{
  await withShopper(async(_,say)=>{
    const start=await say("What matters when choosing a gaming mouse?");
    expect(start.reply?.text).toContain(intro.answer);
    expect(start.reply?.products).toEqual([]);
    expect([start.counts,start.generations]).toEqual([1,1]);
    const dpi=await say("Explain mouse DPI in simple terms.");
    expect(dpi.reply?.text).toMatch(/sensitivity/);
    expect([dpi.counts,dpi.generations]).toEqual([0,0]);
    expect((await say(mice)).context?.refs).toEqual(pair);
    const pick=await say("Lower weight first, then price");
    expect(pick.context?.refs).toEqual(["MS-AIM","MS-SWIFT"]);
    expect(pick.reply?.products[0].sku).toBe("MS-AIM");
    expect(pick.reply?.advice).toMatchObject({sku:"MS-AIM",reason:expect.stringMatching(/Aim 54.*54 g/),tradeoff:expect.stringContaining("₹3,600.00")});
    const comparison=await say("Compare the first two mice on weight");
    expect(comparison.reply?.text).toMatch(/Aim 54.*54.*Swift 60.*60/);
    expect((await say("What do I get for the extra money?")).reply?.text).toMatch(/6 g lighter.*only if/);
    const selected=await say("I prefer the first one.");
    expect([selected.context?.focus,selected.counts,selected.generations]).toEqual(["MS-AIM",0,0]);
    const cheaper=await say("Find a cheaper alternative");
    expect(cheaper.reply?.advice).toMatchObject({sku:"MS-SWIFT",tradeoff:expect.stringMatching(/receiver/)});
    const decline=await say("I'll pass.");
    expect([decline.cart.count,decline.receipts,decline.grant,decline.context?.focus]).toEqual([0,0,undefined,undefined]);
  },compare,()=>intro);
});

test("B · hard and soft requirements, budget edits and stale category authority",async()=>{
  await withShopper(async(_,say)=>{
    await say("Gaming mice with receiver below 5500");
    const soft=await say("White is optional.");
    expect(soft.context?.search.conditions).toEqual(expect.arrayContaining([
      expect.objectContaining({code:"connections",strength:"required"}),
      expect.objectContaining({code:"color",strength:"preferred"})]));
    const more=await say("Raise the budget by ₹500");
    expect(more.context?.search).toMatchObject({max:"6000.00",maxInclusive:false});
    expect(more.context?.refs).toEqual(["MS-AIM"]);
    expect((await say("Forget the colour requirement")).context?.search.conditions).toEqual([expect.objectContaining({code:"connections"})]);
    await say("I prefer lighter mice");
    expect((await say("The first one")).context?.focus).toBe("MS-AIM");
    const changed=await say("Switch to headphones with the same budget");
    expect(changed.context?.search).toMatchObject({max:"6000.00",category:"headphones",conditions:[],keywords:[]});
    expect(changed.context?.focus).toBeUndefined();
    expect(changed.context?.preferences).toBeUndefined();
    const stale=await say("Add two of my previous selection");
    expect([stale.reply?.proposal,stale.receipts,stale.cart.count]).toEqual([undefined,0,0]);
  });
});

test("C · retain selection and eligibility through a lesson, then inspect and compare",async()=>{
  await withShopper(async(_,say)=>{
    const first=await say(mice);
    await say("The runner-up");
    const tip=await say("What is RAM used for?");
    expect(tip.reply?.text).toContain("General guidance");
    expect(tip.reply?.advice).toBeUndefined();
    const example=await say("Can you give me an example?");
    expect(example.reply?.text).toContain("RAM");
    expect(example.context?.focus).toBe("MS-AIM");
    expect((await say("What is its DPI?")).reply?.text).toMatch(/Aim 54.*26000/);
    const comparison=await say("Compare their weights");
    expect(comparison.reply?.text).toMatch(/Swift 60.*Aim 54/);
    expect(comparison.context?.refs).toEqual(pair);
    expect(comparison.context?.search).toEqual(first.context?.search);
    expect(comparison.cart.count).toBe(0);
  },compare,()=>({topic:"memory",answer:"RAM holds active programs and working data."}));
});

test("D · carry a reviewed concept to verified displayed facts and a cheaper option",async()=>{
  await withShopper(async(_,say)=>{
    await say("Study headphones up to 4000");
    const lesson=await say("What does ANC mean?");
    expect(lesson.reply?.text).toMatch(/counter-sound/);
    const facts=await say("Which of these headphones support it?");
    expect(facts.reply?.text).toMatch(/Campus Wire.*no.*Classroom Talk.*no.*Focus 32.*yes/);
    expect([facts.counts,facts.generations]).toEqual([0,0]);
    expect((await say("What is the battery life of the third one?")).reply?.text).toMatch(/Focus 32.*32/);
    const device=await say("Will these headphones work with my laptop?");
    expect(device.reply?.text).toMatch(/can’t verify.*connector/);
    expect(device.context?.focus).toBe("HP-FOCUS");
    const save=await say("Show me something cheaper");
    expect(save.reply?.products[0].sku).toBe("HP-CAMPUS");
    expect(save.cart.count).toBe(0);
  });
});

test("E · interruption cancels authority even across a return and an old confirmation",async()=>{
  await withShopper(async(step,say)=>{
    expect((await say("Could you add KB-BLUE to my basket?")).context?.draft?.target).toBe("KB-BLUE");
    const review=await say("Two please.");
    expect(review.reply?.proposal).toMatchObject({sku:"KB-BLUE",quantity:2});
    const lesson=await say("What is an SSD?");
    expect(lesson.reply?.text).toContain("General guidance");
    expect(lesson.context?.draft).toBeUndefined();
    const back=await say("Yes, continue");
    expect([back.grant,back.reply?.proposal,back.cart.count]).toEqual([undefined,undefined,0]);
    const stale=await step(event({event:"confirm",state:"blocked",sku:"KB-BLUE",quantity:2}));
    expect(stale.probe.invoked).toBe(true);
    expect(stale.actual.error).toMatch(/STALE|PROOF/);
    expect(stale.actual.receipts).toBe(0);
    const fresh=await say("Review two KB-BLUE");
    expect(back.reply?.text).toContain("no active review");
    expect(fresh.reply?.proposal).toMatchObject({sku:"KB-BLUE",quantity:2});
    expect(fresh.reply?.proposal?.id).not.toBe(review.reply?.proposal?.id);
    const canceled=await step(event({event:"cancel",state:"canceled"}));
    expect(canceled.actual.kind).toBe("canceled");
    expect(canceled.actual.revision).toBe("0");
  },q=>q.message.includes("KB-BLUE")?{...empty,intent:"add",mention:"KB-BLUE",quantity:q.message.startsWith("Review")?2:null}:simulatePacket(q),
  ()=>({topic:"storage",answer:"An SSD keeps files in flash memory."}));
});

test("F · a display comparison stays educational until a new shopping request",async()=>{
  await withShopper(async(_,say)=>{
    const opening=await say("How do OLED and IPS differ?");
    expect(opening.reply?.text).toContain(display.answer);
    for(const q of ["Explain that more simply.","Why does that matter?","What about gaming?",
      "How does it compare with the other technology?","Can you give me an example?","Would that be useful for programming?"]){
      const turn=await say(q);
      expect.soft(turn.reply?.text,q).toMatch(/OLED.*IPS|IPS.*OLED/);
      expect.soft([turn.counts,turn.generations,turn.cart.count],q).toEqual([0,0,0]);
      expect.soft(turn.reply?.products,q).toEqual([]);
    }
    expect((await say("Which monitor should I buy today?")).reply?.text).toContain("can’t check");
    expect((await say("Office mice under 2000")).reply?.products.length).toBeGreaterThan(0);
  },undefined,()=>display);
});

test("G · avoid upselling, identify a real trade-off and accept a refusal",async()=>{
  await withShopper(async(_,say)=>{
    const advice=await say("Do I need a premium keyboard to write code?");
    expect(advice.reply?.text).toMatch(/keep/i);
    expect(advice.reply?.products).toEqual([]);
    const offer=await say("Programming keyboards under 3000");
    expect(offer.reply?.advice?.sku).toBe("KB-MARGIN");
    const lowest=await say("Lower price first");
    expect(lowest.reply?.products[0].sku).toBe("KB-MARGIN");
    const limits=await say("What are the drawbacks of the first one?");
    expect(limits.reply?.text).toMatch(/Margin 75.*(backlight|USB|membrane)/i);
    const refuse=await say("I'll keep my keyboard.");
    expect(refuse.reply?.products).toEqual([]);
    expect([refuse.reply?.advice,refuse.grant,refuse.context?.draft,refuse.receipts]).toEqual([undefined,undefined,undefined,0]);
  },undefined,()=>({topic:"input",answer:"Keep a comfortable keyboard unless something gets in your way."}));
});

test("H · recover from unavailable service, bad prose, incomplete facts and stale results",async()=>{
  await withShopper(async(step,say,age)=>{
    const down=await step(event({event:"outage",state:"failure",message:"Gaming keyboards under 4000",error:"UNAVAILABLE"}));
    expect([down.actual.error,down.actual.counts,down.actual.generations]).toEqual(["UNAVAILABLE",2,0]);
    await step(event({event:"reset",state:"reset"}));
    const bad=await say("What is a processor?");
    expect(bad.reply?.text).toMatch(/unavailable/);
    expect(bad.generations).toBe(1);
    await say("commuting headphones below 2500");
    expect((await say("What is the battery life of the first one?")).reply?.text).toMatch(/unknown/);
    const sold=await say("Review one HP-TRAVEL");
    expect(sold.reply?.proposal).toBeUndefined();
    await say("Start over");
    await say(mice);
    await age("revision");
    expect((await say("The second one")).reply?.kind).toBe("clarify");
    const conflict=await say("Between ₹7000 and ₹2000");
    expect(conflict.context?.unresolved).toBe(true);
    const fixed=await say("At most 5000");
    expect(fixed.reply?.products[0].sku).toBe("MS-SWIFT");
    expect([fixed.cart.count,fixed.receipts,fixed.grant]).toEqual([0,0,undefined]);
  },undefined,()=>({topic:"compute",answer:"Only ₹100 today."}));
});

test.each([
  ["Compare 60 Hz and 144 Hz","A refresh rate of 144 Hz means 144 refreshes per second.",/60.*144.*second/],
  ["What is the difference between 1080p and 1440p?","1440p has more vertical pixels than 1080p.",/1080.*1440.*vertical/],
  ["What does a 1,000 Hz polling rate mean?","A polling rate of 1000 Hz means a thousand polls per second.",/1000.*second/],
  ["How do 2.4 GHz and 5 GHz Wi-Fi differ?","The 2.4 GHz band often reaches farther.",/2\.4.*5.*range/],
] as const)("A2 · numerical lesson grounded in a unit, never generated digits: %s",async(q,raw,fact)=>{
  await withShopper(async(_,say)=>{
    expect(checkedLesson({topic:"other",answer:raw},q,[]).text).toBe(offlineText);
    const r=await say(q);
    expect(r.reply?.text).toMatch(fact);
    expect(r.reply?.text).not.toBe(raw);
    expect([r.counts,r.generations,r.cart.count]).toEqual([0,0,0]);
  },undefined,()=>({topic:"other",answer:raw}));
});
test("A2 · sufficiency depends on workload, no invented universal RAM cutoff",async()=>{
  await withShopper(async(_,say)=>{
    const q="Is 16 GB of RAM enough for programming?";
    expect(checkedLesson({topic:"memory",answer:"16 GB is enough for everything."},q,[]).text).toBe(offlineText);
    const r=await say(q);
    expect(r.reply?.text).toMatch(/workload|tools/);
    expect(r.reply?.text).not.toContain("16");
    expect(r.cart.count).toBe(0);
  },undefined,()=>({topic:"memory",answer:"16 GB can be enough for some workloads."}));
});

test("A1 A2 no invented pair or cross-category comparison",async()=>{
  await withShopper(async(_,say)=>{
    await say("Study headphones up to 4000");
    for(const q of ["Compare their weights","Compare the first two mice on weight"]) {
      const r=await say(q);
      expect(r.reply?.kind).toBe("clarify");
      expect(r.reply?.products).toEqual([]);
      expect(r.cart.count).toBe(0);
    }
  },compare);
});
test("Q2 broad display context cannot invent a specific comparison",async()=>{
  await withShopper(async(_,say)=>{
    await say("What is refresh rate?");
    const detail=await say("Explain that more simply.");
    expect(detail.reply?.text).toContain("name the technology");
    expect(detail.generations).toBe(0);
    expect(detail.reply?.text).not.toMatch(/OLED|IPS/);
  },undefined,()=>({topic:"display",answer:"Refresh rate describes how often a screen refreshes."}));
});
test("A2 numerical questions cannot turn store claims into a unit lesson",()=>{
  for(const q of ["Compare 60 Hz and 144 Hz on the second one","Is 16 GB RAM in stock?",
    "Add a 144 Hz screen","What is the price of 1440p?","Which of these supports 5 GHz Wi-Fi?"])
    expect(lessonPlan(q)).toBeUndefined();
});
test("Q5 transient counting retry is separate from generation and local selection",async()=>{
  await withShopper(async(step,say)=>{
    const result=await step(event({event:"retryCount",state:"list",hard:{category:"mice",max:6000,purpose:"gaming"},message:mice}));
    expect(result.actual.ids).toEqual(pair);
    expect([result.actual.counts,result.actual.generations,result.actual.receipts]).toEqual([2,1,0]);
    const selected=await say("The first result");
    expect([selected.context?.focus,selected.counts,selected.generations]).toEqual(["MS-SWIFT",0,0]);
  });
});
