import {randomBytes} from "node:crypto";
import {afterAll,beforeAll,expect,test,vi} from "vitest";
import {intent,type Interpretation,type Packet} from "@/domain/guide-semantics";
import {recognize} from "@/domain/guide-actions";
import {candidate,expectations,type Scenario} from "./contract";
import {examples,journey,edit,empty} from "./diagnostics";
import {start,close,withShopper} from "./offline";

vi.mock("server-only",()=>({}));
beforeAll(async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  await start();
});
afterAll(async()=>{await close();vi.unstubAllEnvs();});

// Public controls written before the correction. The old classifier yielded
// six nulls and two local interruptions. No inference quality is inferred here.
test.each([
  "I'm hunting for a featherlight gaming mouse below ₹3,000, any picks?",
  "Could you recap what's sitting in my basket and the subtotal?",
  "Walk me through the specs on KB-BLUE, please.",
  "Any headphons around for long lectures?!",
  "If possible, I'd prefer Bluetooth for my commute.",
  "No microphone please, keep everything else.",
  "Scratch that price point, cap it at twelve hundred this time.",
  "Is the runner-up suitable for wired use?"
])("A1 Q2 full screened packet %s",async text=>{
  const received:Packet[]=[];
  await withShopper(async(_,say)=>{
    const observation=await say(text);
    expect(received.map(x=>x.message)).toEqual([text]);
    expect(observation.counts).toBe(1);
    expect(observation.generations).toBe(1);
    expect(observation.cart.count).toBe(0);
  },input=>{received.push(input);return empty;});
});

// A. Only semantic labels cross the mock SDK boundary. No product, answer,
// action or cart result is injected. Check that all intended messages arrived.
test("A1–A3 natural discovery, selection, question, read, replacement and barrier",async()=>{
  const received:Packet[]=[];
  await withShopper(async(step,say)=>{
    const sizes:number[]=[];
    for (const e of expectations(journey)) {
      const result=await step(e);
      sizes.push(...result.requestBytes);
      expect(result.failed).toEqual([]);
      expect(result.assessment.task).toBe("passed");
    }
    process.stdout.write("N01 serialized generation bytes "+sizes.join(",")+"\n");
    expect(received.map(p=>p.message)).toEqual(examples.map(([message])=>message));
    expect(received[1].cards.map(p=>p.sku)).toEqual(["KB-SIGNAL","KB-BLUE"]);
    expect(received[2].selected).toBe(2);
    expect(received[5].requirements).toMatchObject({category:"keyboard",keywords:["gaming"],max:"2800.00"});
    const stale=await say("How much is it?");
    expect(stale.reply?.kind).toBe("clarify");
    expect(stale.context).toMatchObject({refs:[],unresolved:true});
    expect((await say("Add one of the first result")).cart.revision).toBe("0");
  },p=>{received.push(p);return examples[received.length-1]?.[1]??empty;});
  process.stdout.write("A · scripted interpretations · "+candidate+"\n");
});

test("A2–A4 noisy read-only selection, missing quantity and superseding edits",async()=>{
  const labels:Interpretation[]=[examples[0][1],{...empty,intent:"interest",position:2,
    relation:"current",mention:"second",field:"price"},
    {...empty,intent:"add",position:2,quantity:null},examples[4][1],
    {...empty,intent:"select",position:2}];
  await withShopper(async(_,say)=>{
    await say(examples[0][0]);
    const selection=await say("The second really appeals to me.");
    expect(selection.context?.focus).toBe("KB-BLUE");
    expect(selection.reply?.proposal).toBeUndefined();
    const missing=await say("Could you tuck the second into my basket?");
    expect(missing.context?.draft?.quantity).toBeNull();
    expect(missing.reply?.proposal).toBeUndefined();
    const changed=await say(examples[4][0]);
    expect(changed.context?.refs).toEqual(["KB-SIGNAL"]);
    expect(changed.context?.draft).toBeUndefined();
    expect(changed.context?.focus).toBeUndefined();
    const obsolete=await say("The second really appeals to me.");
    expect(obsolete.reply?.kind).toBe("clarify");
    expect(obsolete.cart.revision).toBe("0");
    expect(labels).toHaveLength(0);
  },()=>labels.shift());
});

test("A3 spurious action slots cannot turn a preference into a write",async()=>{
  const labels=[examples[0][1],{...empty,intent:"add",position:2,quantity:2}];
  await withShopper(async(_,say)=>{
    await say(examples[0][0]);
    const result=await say("I like the second one best.");
    expect(result.cart.revision).toBe("0");
    expect(result.reply?.proposal).toBeUndefined();
    expect(result.reply?.mutation).toBeUndefined();
    expect(labels).toHaveLength(0);
  },()=>labels.shift());
});

test("A2 literal name, SKU, fact comparison and inherited hard constraints",async()=>{
  const labels:Interpretation[]=[
    {...empty,intent:"inspect",mention:"Orbit 75"},
    {...empty,intent:"question",mention:"KB-BLUE",field:"connections"},
    {...empty,intent:"compare",position:1,other:2,field:"price"},
    {...empty,intent:"correct_requirements",changes:[edit("max","3000","3,000","lte")]},
  ];
  await withShopper(async(_,say)=>{
    expect((await say("Walk me through Orbit 75, please.")).reply?.products[0].sku).toBe("KB-BLUE");
    expect((await say("Which connections ship with KB-BLUE?")).reply?.text).toContain("Bluetooth");
    await say("gaming keyboards under 4000");
    const compare=await say("Stack up those two prices side by side");
    expect(compare.reply?.text).toMatch(/Signal 75.*2,699.*Orbit 75.*3,299/);
    const replaced=await say("Drop that ceiling to 3,000, please!");
    expect(replaced.context?.refs).toEqual(["KB-SIGNAL"]);
    expect(replaced.context?.search.keywords).toEqual(["gaming"]);
    expect(replaced.cart.count).toBe(0);
    expect(labels).toHaveLength(0);
  },()=>labels.shift());
});

test("A3 A4 reviewed conversational add, foreign and forged rejection, exactly once recovery and verified cart",async()=>{
  const message="Could you tuck one of the runner-up into my basket?";
  const s:Scenario={...journey,steps:[journey.steps[0],
    {event:"say",state:"review",message,sku:"KB-BLUE",quantity:1},
    {event:"foreign",state:"blocked"},{event:"forge",state:"blocked",error:"PROOF"},
    {event:"confirm",state:"added",sku:"KB-BLUE",quantity:1},
    {event:"lookup",state:"recovered"},{event:"retryDecision",state:"recovered"},
    {event:"reconfirm",state:"blocked",error:"STALE"},
    {event:"say",state:"cart",message:"Could you recap what's sitting in my basket and the subtotal?"}]};
  expect(recognize(message,["KB-SIGNAL","KB-BLUE"])).toBeUndefined();
  const inputs=[examples[0][1],{...empty,intent:"add",quantity:1,position:2},examples[3][1]];
  await withShopper(async step=>{
    for (const e of expectations(s)) {
      const r=await step(e);
      expect(r.failed,e.event).toEqual([]);
      expect(r.assessment.task,e.event).toBe("passed");
      if (["forge","foreign","confirm","lookup","retryDecision","reconfirm"].includes(e.event))
        expect(r.assessment.checks[e.event]).toBe("passed");
    }
    expect(inputs).toHaveLength(0);
  },()=>inputs.shift());
});

test("A1 A4 unresolved correction supersedes a review and quarantines old positions until resolved",async()=>{
  const change="Scratch that price point, cap it at twelve hundred this time.";
  const s:Scenario={...journey,steps:[journey.steps[0],
    {event:"say",state:"review",message:"Review one KB-BLUE",sku:"KB-BLUE",quantity:1},
    journey.steps[5],{event:"reconfirm",state:"blocked",error:"STALE"}]};
  const inputs=[examples[0][1],examples[5][1],{...empty,intent:"refine",changes:[edit("color","blue","blue")]},
    {...empty,intent:"question",position:2,field:"stock"},
    {...empty,intent:"correct_requirements",changes:[edit("max","1200","twelve hundred","lte")]}];
  await withShopper(async(step,say)=>{
    for (const e of expectations(s)) expect((await step(e)).failed).toEqual([]);
    const unrelated=await say("blue only");
    expect(unrelated.context).toMatchObject({refs:[],unresolved:true});
    const stale=await say("Any units remaining of number two?");
    expect(stale.reply?.products).toEqual([]);
    expect(stale.context?.unresolved).toBe(true);
    const corrected=await say(change);
    expect(corrected.reply?.kind).toBe("noMatch");
    expect(corrected.context?.search).toMatchObject({max:"1200.00",keywords:["gaming"]});
    expect(corrected.cart.count).toBe(0);
  },()=>inputs.shift());
});

test("Q1 Q2 reject forged authority, block sensitive requests before counting",async()=>{
  let requests=0;
  await withShopper(async(_,say)=>{
    for (const secret of ["OTP 3141","me@example.invalid","sk-testcredential123","call me 1234567890"]) {
      const result=await say("headphones "+secret);
      expect(result.counts).toBe(0);
      expect(JSON.stringify(result.context)).not.toContain(secret);
    }
    const forged=await say("What about the runner-up?");
    expect(forged.error).toBe("INVALID");
    expect(forged.cart.count).toBe(0);
    expect(requests).toBe(1);
  },()=>{requests++;return {...empty,approved:true};});
});

test("A1 negative preference and unfamiliar misspelling retain the typed filter",async()=>{
  const labels=[{...empty,intent:"discover",changes:[edit("category","headphones","headphons")]},
    {...empty,intent:"negate",changes:[edit("microphone","true","No microphone","exclude")]}];
  await withShopper(async(_,say)=>{
    await say("Any headphons around for long lectures?!");
    const choice=await say("No microphone please, keep everything else.");
    expect(choice.context?.search.conditions).toContainEqual({code:"microphone",operator:"exclude",values:["true"],strength:"required"});
    expect(choice.reply?.products.length).toBeGreaterThan(0);
    expect(choice.reply?.products.every(p=>p.facts.includes("Microphone no"))).toBe(true);
  },()=>intent.parse(labels.shift()));
});

test("Q5 failed interpretation blocks prior references, manual cart remains operational",async()=>{
  const s:Scenario={...journey,steps:[journey.steps[0],{event:"outage",state:"failure",message:examples[4][0],error:"UNAVAILABLE"},
    {event:"say",message:"the first one",state:"clarify"},{event:"manual",state:"manual",sku:"KB-BLUE",quantity:1}]};
  await withShopper(async step=>{
    for (const e of expectations(s)) expect((await step(e)).failed).toEqual([]);
  },()=>examples[0][1]);
});

test("A1 Q6 imperfect semantic generation repaired before a single catalog search",async()=>{
  await withShopper(async(_,say)=>{
    const first=await say(examples[0][0]);
    expect(first.generations).toBe(1);
    expect(first.counts).toBe(1);
    expect(first.context?.search).toMatchObject({category:"keyboard",keywords:["gaming"],max:"4000.00",maxInclusive:false});
    expect(first.context?.refs).toEqual(["KB-SIGNAL","KB-BLUE"]);
    expect(first.cart.revision).toBe("0");
  },()=>({...empty,intent:"discover",changes:[edit("category","keyboard","keyboards"),edit("max","4000","4,000","lte")]}));
});

test("A1 A4 conflicting edits suspend prior results and revoke pending authority",async()=>{
  const s:Scenario={...journey,steps:[journey.steps[0],
    {event:"say",state:"review",message:"Review one KB-BLUE",sku:"KB-BLUE",quantity:1},
    {event:"say",state:"clarify",message:"Could you keep it above 3100 but below 2800?"},
    {event:"reconfirm",state:"blocked",error:"STALE"}]};
  const inputs=[examples[0][1],{...empty,intent:"refine",changes:[edit("max","2800","2800","lt")]}];
  await withShopper(async(step,say)=>{
    for (const e of expectations(s)) {
      const r=await step(e);
      expect(r.failed,e.event).toEqual([]);
      if (e.state==="clarify") {
        expect(r.actual.order).toEqual([]);
        expect(r.actual.draft).toBeUndefined();
        expect(r.actual.focus).toBeUndefined();
      }
    }
    const stale=await say("Add one of the first result");
    expect(stale.cart.revision).toBe("0");
    expect(stale.reply?.proposal).toBeUndefined();
  },()=>inputs.shift()??empty);
});
