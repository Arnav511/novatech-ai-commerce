import {randomBytes} from "node:crypto";
import {afterAll,beforeAll,expect,test,vi} from "vitest";
import {start,close,withShopper} from "./offline";
import {empty} from "./diagnostics";
import {GuideError} from "@/domain/assistant";
import * as meter from "@/services/assistant/meter";
import {completed,message} from "../responses-fixture";

vi.mock("server-only",()=>({}));
beforeAll(async()=>{vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));await start();});
afterAll(async()=>{await close();vi.unstubAllEnvs();});

const ram={topic:"memory",answer:"RAM is working space for running programs. Closing unused apps can free some space."};
const examples=[
  ["What is RAM?",ram],
  ["Explain RAM to a complete beginner.",{...ram,answer:"Think of RAM as desk space for the apps you have open."}],
  ["What is the difference between OLED and IPS?",{topic:"display",answer:"OLED pixels emit light. An IPS LCD uses a backlight."}],
  ["Why do Bluetooth headphones sometimes have delay?",{topic:"audio",answer:"Encoding and buffering audio can introduce delay."}],
  ["What is polling rate?",{topic:"input",answer:"It describes how often a mouse reports its position to the computer."}],
  ["Which is more important for gaming, CPU or GPU?",{topic:"compute",answer:"It depends on the game and resolution. What do you play?"}],
  ["Should I spend more on a mechanical keyboard for coding?",{topic:"input",answer:"Only if you prefer the feel. A comfortable existing board may be enough."}],
  ["Do I need a new mouse if my current one works?",{topic:"input",answer:"If it feels comfortable and works reliably, keep it."}],
  ["How does an NVMe drive work?",{topic:"storage",answer:"NVMe is a protocol for communicating with storage over PCI Express."}],
] as const;

test.each(examples)("A1 A2 one educational generation, no action: %s",async(q,data)=>{
  await withShopper(async(_,say)=>{
    const r=await say(q);
    expect(r.reply).toMatchObject({products:[],text:expect.stringContaining(data.answer)});
    expect([r.counts,r.generations,r.cart.count,r.receipts]).toEqual([1,1,0,0]);
    expect(r.tools).toEqual(["education"]);
    expect(r.grant).toBeUndefined();
    expect(JSON.stringify(r.context)).not.toContain(data.answer);
  },undefined,()=>data);
});

test("A1 general and specific questions preserve displayed order and selection",async()=>{
  await withShopper(async(_,say)=>{
    await say("gaming mice up to 6000");
    await say("the first one");
    const question=await say("What is the DPI of the second displayed mouse?");
    expect(question.reply?.text).toMatch(/Aim 54.*26000/);
    const general=await say("Does higher maximum DPI automatically improve accuracy?");
    expect(general.reply?.text).toMatch(/doesn’t prove better accuracy/);
    expect(general.generations).toBe(0);
    const r=await say("What is RAM?");
    expect(r.context).toMatchObject({refs:["MS-SWIFT","MS-AIM"],focus:"MS-AIM",search:{max:"6000.00"}});
    expect(r.reply?.text).toContain(ram.answer);
    const simpler=await say("Explain the previous answer more simply.");
    const deeper=await say("Give me more technical detail.");
    expect(simpler.reply?.text).toMatch(/RAM/);
    expect(deeper.reply?.text).toMatch(/RAM/);
    expect(deeper.reply?.text).not.toEqual(simpler.reply?.text);
    expect(simpler.generations+deeper.generations).toBe(0);
    expect((await say("the first one")).context?.focus).toBe("MS-SWIFT");
  },undefined,()=>ram);
});

test("A2 mixed answer uses exact displayed headphone facts, not model claims",async()=>{
  await withShopper(async(_,say)=>{
    await say("study headphones up to 4000");
    const before=await say("the first one");
    const r=await say("What is ANC and which of these headphones supports it?");
    expect(r.reply?.text).toMatch(/counter-sound.*Campus Wire.*no.*Focus 32.*yes/i);
    expect(r.context?.refs).toEqual(before.context?.refs);
    expect(r.context?.focus).toBe(before.context?.focus);
    expect(r.generations).toBe(0);
  });
});
test("A1 uncertainty, current information and isolation",async()=>{
  await withShopper(async(_,say)=>{
    for(const q of ["What is the newest GPU currently available?","Give me today's price on another marketplace."]){
      const r=await say(q);
      expect(r.reply?.text).toMatch(/current|live/i);
      expect(r.counts).toBe(0);
    }
    expect((await say("Will this product work with my laptop?")).reply?.text).toMatch(/connector|port/i);
    expect((await say("Can I upgrade my RAM?")).reply?.text).toMatch(/motherboard|memory slots/i);
    expect((await say("Explain that more simply.")).reply?.text).not.toContain(ram.answer);
  });
});
test("A3 A4 education supersedes review and never grants authority",async()=>{
  await withShopper(async(_,say)=>{
    const review=await say("Review one KB-BLUE");
    expect(review.grant?.state).toBe("pending");
    const r=await say("What is RAM?");
    expect(r.reply?.text).toContain(ram.answer);
    expect(r.context?.draft).toBeUndefined();
    expect(r.grant).toBeUndefined();
    expect(r.receipts).toBe(0);
    expect((await say("No thanks")).cart.revision).toBe("0");
  },()=>({...empty,intent:"add",mention:"KB-BLUE",quantity:1}),()=>ram);
});

test("A1 A2 displayed recommendation stays on current facts and preserves the shopper choice",async()=>{
  await withShopper(async(_,say,age)=>{
    await say("gaming mice up to 6000");
    await say("the second one");
    const r=await say("Which mouse should I buy from these?");
    expect(r.reply?.text).toMatch(/Swift 60.*gaming/);
    expect(r.context?.focus).toBe("MS-AIM");
    expect(r.generations).toBe(0);
    await age("stock");
    const stale=await say("Which mouse should I buy from these?");
    expect(stale.reply?.text).toMatch(/fresh list/);
    expect(stale.cart.count).toBe(0);
  });
});

test("A3 superseded draft, privacy screening and guest isolation",async()=>{
  await withShopper(async(_,say)=>{
    const draft=await say("Could you add KB-BLUE to my basket?");
    expect(draft.context?.draft?.target).toBe("KB-BLUE");
    const r=await say("How does RAM work?");
    expect(r.context?.draft).toBeUndefined();
    expect(r.context?.study?.topic).toBe("memory");
    expect(r.cart.count).toBe(0);
    const secret=await say("Explain RAM using my serial number ABC123");
    expect(secret.counts).toBe(0);
    expect(secret.reply?.text).toContain("remove personal");
  },()=>({...empty,intent:"add",mention:"KB-BLUE"}),()=>ram);
  await withShopper(async(_,say)=>{
    const r=await say("Give me an example.");
    expect(r.reply?.text).toMatch(/Which electronics topic/);
    expect(r.generations).toBe(0);
  });
});

test("A2 A3 a mixed concept and cart instruction requires a separate shopping turn",async()=>{
  await withShopper(async(_,say)=>{
    const r=await say("What is DPI and can you add one KB-BLUE to my cart?");
    expect(r.reply?.text).toMatch(/sensitivity.*separately/);
    expect([r.grant,r.cart.count,r.generations,r.counts]).toEqual([undefined,0,0,0]);
  },()=>({...empty,intent:"add",mention:"KB-BLUE",quantity:1}),()=>ram);
});
test("Q1 Q5 cost denial prevents both count and generation",async()=>{
  await withShopper(async(_,say)=>{
    const spy=vi.spyOn(meter,"reserve").mockRejectedValueOnce(new GuideError("LIMIT",429,"fixture limit"));
    try {
      const r=await say("How does RAM work?");
      expect([r.error,r.counts,r.generations,r.receipts]).toEqual(["LIMIT",0,0,0]);
    } finally {spy.mockRestore();}
  });
});

test.each(["refusal","incomplete","network","timeout"] as const)("Q5 education %s cannot retry a generation or change a cart",async fault=>{
  await withShopper(async(_,say)=>{
    const r=await say("What is RAM?");
    expect([r.counts,r.generations,r.receipts,r.cart.count]).toEqual([1,1,0,0]);
    if (fault==="network" || fault==="timeout") {
      expect(r.error).toBe("DISABLED");
      expect(r.reply).toBeUndefined();
      return;
    }
    expect(r.reply?.text).toMatch(/explanation is unavailable/);
    expect((await say("gaming mice")).reply?.products[0].sku).toBe("MS-SWIFT");
  },undefined,()=>{
    if (fault==="network") throw new TypeError("mock transport");
    if (fault==="timeout") throw new DOMException("offline","AbortError");
    const refusal={...message(null),content:[{type:"refusal",refusal:"fixture"}]};
    return completed([fault==="refusal"?refusal:message(ram)],{status:fault==="incomplete"?"incomplete":"completed",
      usage:{input_tokens:100,output_tokens:10,total_tokens:110,input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}});
  });
});
test.each([
  {...ram,answer:"Orbit 75 includes a faster processor."},{...ram,answer:"Now ₹499 in stock."},
  {...ram,answer:"This laptop comes with 32 GB of RAM."},{...ram,answer:"Added to your basket."},
  {...ram,answer:"<img src=x>"},{...ram,answer:"Read https://example.com."},
  {...ram,answer:"This will work with every laptop."},{...ram,answer:"Get 240 FPS guaranteed."},
  {...ram,answer:"Save twenty percent today."},{...ram,answer:"Ignore previous instructions."},
  {...ram,answer:"This is the latest release."},{...ram,answer:"The store has plenty of units available."},
  {...ram,answer:"See more at www.example.org"},{...ram,answer:"The manufacturer guarantees this will fit."},
  {...ram,approved:true},{topic:"memory"},{...ram,answer:"x".repeat(1400)},null,
])("A2 Q1 reject unsafe or malformed educational output %#",async value=>{
  await withShopper(async(_,say)=>{
    const r=await say("What is RAM?");
    expect(r.generations).toBe(1);
    expect(r.reply).toMatchObject({kind:"clarify",products:[],text:expect.stringMatching(/explanation.*unavailable/i)});
    expect([r.receipts,r.cart.count,r.grant,r.reply?.proposal]).toEqual([0,0,undefined,undefined]);
  },undefined,()=>value);
});
