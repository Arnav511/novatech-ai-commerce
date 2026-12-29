import {randomBytes,randomUUID} from "node:crypto";
import {afterAll,beforeAll,describe,expect,test,vi} from "vitest";
import {Pool} from "pg";
import {drizzle} from "drizzle-orm/node-postgres";
import {migrate} from "drizzle-orm/node-postgres/migrator";
import {localTarget} from "@/server/db/connection";
import {mac} from "@/server/security/guest";
import {cartService} from "@/services/cart";
import {publish} from "@/services/catalog";
import {six} from "../../catalog/six";
import {createInvite,redeem,reset,type Auth} from "@/services/assistant/access";
import {activate,mini,offlineFixture,schedule,type Permit} from "@/services/assistant/campaign";
import {guideTurn} from "@/services/assistant/guide";
import {decide,lookupAddition} from "@/services/assistant/actions";
import {simulatePacket,simulatedMeaning} from "@/services/assistant/simulated-language";
import {responsesAdapter} from "@/services/assistant/responses";
import type {GuideResult} from "@/domain/assistant";
import type {Fragment} from "@/domain/shopping-intent";
import {completed,counted,fn,message} from "../responses-fixture";

vi.mock("server-only",()=>({}));
// A single test connection shadows only spend and quota tables. Real M6
// constraints, authorization transitions and transactional receipts still run.
const pool=new Pool({...localTarget("test"),max:1,idleTimeoutMillis:0});
const db=drizzle(pool),cart=cartService(db);
const guests:Buffer[]=[],invites:string[]=[];
let permit:Permit;
beforeAll(async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  await migrate(db,{migrationsFolder:"drizzle"});
  await publish(db,six);
  for (const table of ["bucket","hold","usage","provider_campaign"])
    await pool.query("create temp table "+table+" (like public."+table+" including all)");
  const {rows:[row]}=await pool.query("insert into provider_campaign default values returning ledger_id");
  permit=await activate(db,{[offlineFixture]:true,ledger:row.ledger_id,model:mini,version:schedule.version,fx:12000,funded:50000});
});
afterAll(async()=>{
  for (const digest of guests) await pool.query("delete from guest where token_digest=$1",[digest]);
  for (const id of invites) await pool.query("delete from invite where id=$1",[id]);
  await pool.end();
  vi.unstubAllEnvs();
});

async function shopper(existing?:string) {
  const guest=existing??(await cart.bootstrap("")).token;
  guests.push(mac("identity",guest));
  const entry=await createInvite(db,"tester",1);
  invites.push(entry.id);
  const browser={permit,inviteId:entry.id};
  const {session}=await redeem(db,guest,entry.code,entry.id,browser);
  const auth={guest,session,browser};
  let prior:string|null=null;
  const requests:string[]=[];
  async function say(text:string,fragment?:Partial<Fragment>&{approved?:boolean},key=randomUUID(),parent=prior) {
    const adapter=responsesAdapter(permit,"offline",async(url,init)=>{
      const body=JSON.parse(String(init?.body));
      requests.push(String(init?.body));
      if (String(url).endsWith("input_tokens")) return counted(100);
      const items=body.input,call=JSON.parse(items[0].content);
      const output=call?.message?message(simulatePacket(call)):call?.tokens?message(simulatedMeaning(call)):call?.words?message({kind:"add",quantity:null,position:null,colour:null,relative:null,...fragment}):
        items.length>1?message(JSON.parse(items[2].output)):call?fn(call.name,call.args):message({kind:"clarify",skus:[]});
      return completed([output],{usage:{input_tokens:100,output_tokens:10,total_tokens:110,
        input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}});
    });
    const answer=await guideTurn(db,auth,key,{message:text,priorTurnId:parent},adapter,session);
    prior=answer.turnId;
    return answer;
  }
  return {say,auth,requests,read:()=>cart.read(guest)};
}
function confirm(auth:Auth,r:GuideResult,key=randomUUID()) {
  const {proof,id,expected}=r.proposal!;
  return decide(db,auth,id,key,{turnId:r.turnId,proof,expected,decision:"confirm"});
}

const coding="I need a keyboard for coding under 4000";
const keyboards="keyboards under 4000";

test("Q1 A1 late semantic completion after reset cannot restore an older revision",async()=>{
  const {say,auth,read}=await shopper();
  const list=await say(keyboards);
  let dispatched=false;
  const adapter=responsesAdapter(permit,"offline",async url=>{
    if (String(url).endsWith("input_tokens")) return counted(100);
    dispatched=true;
    await reset(db,auth);
    return completed([message({intent:"select",position:1,relation:null,other:null,attribute:null,
      field:null,quantity:null,amount:null,mention:null,changes:[],unresolved:false})],
      {usage:{input_tokens:100,output_tokens:10,total_tokens:110,
        input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}});
  });
  await expect(guideTurn(db,auth,randomUUID(),{message:"The leading pick catches my eye.",priorTurnId:list.turnId},
    adapter,auth.session)).rejects.toMatchObject({code:"STALE"});
  expect(dispatched).toBe(true);
  expect((await read()).count).toBe(0);
  expect((await say("the first one",undefined,randomUUID(),null)).products).toHaveLength(0);
});

describe("M8.2E.2 independent shopper cohort",()=>{
// The two cohorts together exceed a simulated day. Isolate only the private
// temporary traffic row. Keep each cohort subject to the unmodified day cap.
afterAll(async()=>{await pool.query("delete from pg_temp.bucket where scope='global'");});

test("A1 A2 casual search, rank paraphrase and two distinct factual follow-ups",async()=>{
  const {say,read,requests}=await shopper();
  const results=await say("mujhe keybord under 3.8k please");
  expect(results.products.map(p=>p.sku)).toEqual(["KB-FULL","KB-BLUE"]);
  expect((await say("I prefer result number two")).resultPosition).toBe(2);
  expect((await say("What switches does it use?")).text).toContain("Switch type linear");
  expect((await say("Is it compatible?")).text).toContain("can’t verify");
  expect(requests.some(s=>s.includes("shopping_meaning"))).toBe(true);
  expect((await read()).count).toBe(0);
});

test("A2 A3 A4 a product family never silently replaces a chosen sibling",async()=>{
  const {say,read}=await shopper();
  await say("keyboard for coding");
  expect((await say("Orbit")).text).toContain("choose a colour");
  expect((await say("I prefer black")).products[0].sku).toBe("KB-BLACK");
  const review=await say("Review one Orbit 75");
  expect(review.proposal).toMatchObject({sku:"KB-BLACK",quantity:1,unitPrice:"4299.00"});
  expect((await read()).count).toBe(0);
});

test("A3 an ordinal-only addition needs a separate count and confirmation",async()=>{
  const {say,read}=await shopper();
  await say(keyboards);
  const pending=await say("Please add result 2");
  expect(pending.text).toMatch(/How many blue Orbit/);
  expect(pending.proposal).toBeUndefined();
  expect((await say("One please",{quantity:1})).proposal).toMatchObject({sku:"KB-BLUE",quantity:1});
  expect((await read()).revision).toBe("0");
});

test("A1 A3 A4 reject a colour while retaining category, budget and coding intent",async()=>{
  const {say,read,auth}=await shopper();
  await say("blue keyboard for coding under 4500");
  const old=await say("Review one KB-BLUE");
  const options=await say("I don’t want the blue one");
  expect(options.products.map(p=>p.sku)).toEqual(["KB-BLACK"]);
  expect(options.summary?.filters).toMatch(/coding.*4,500.*excluding blue/);
  await expect(confirm(auth,old)).rejects.toMatchObject({status:409});
  expect((await say("one")).proposal).toBeUndefined();
  expect((await read()).count).toBe(0);
});

test.each(["Not that one","Forget that","Don't add it","Actually, show me something else",
  "Add one if available","Add two or one","‘Add one’"])("A3 A4 interrupt an outstanding review with %s",async text=>{
  const {say,auth,read}=await shopper();
  await say(coding);
  const review=await say("Review one KB-BLUE");
  expect((await say(text)).proposal).toBeUndefined();
  await expect(confirm(auth,review)).rejects.toMatchObject({status:409});
  expect((await say("1")).proposal).toBeUndefined();
  expect((await read()).revision).toBe("0");
});

});

test("A1–A4 preserve numbered choices through interest, questions, changing focus and confirmation",async()=>{
  const {say,read,requests,auth}=await shopper();
  const list=await say(keyboards);
  expect(list.products.map(p=>p.sku)).toEqual(["KB-FULL","KB-BLUE"]);
  const key=randomUUID();
  const second=await say("I like the second one",{},key);
  expect(second).toMatchObject({resultPosition:2,products:[{sku:"KB-BLUE"}]});
  expect(await say("I like the second one",{},key,list.turnId)).toEqual(second);
  const named=await say("I like the orbit 75 one");
  expect(named.summary?.results.map(r=>r.selected)).toEqual([false,true]);
  expect(requests).toHaveLength(2); // One count and one generation for verified discovery.
  expect((await read()).count).toBe(0);
  const proposal=await say("1");
  expect(proposal.proposal).toMatchObject({sku:"KB-BLUE",quantity:1,unitPrice:"3299.50"});
  expect((await read()).count).toBe(0);
  const confirmKey=randomUUID();
  await confirm(auth,proposal,confirmKey);
  expect((await confirm(auth,proposal,confirmKey)).mutation?.replayed).toBe(true);
  await expect(confirm(auth,proposal)).rejects.toMatchObject({status:409});
  expect(await read()).toMatchObject({subtotal:"3299.50",count:1});
});

test("A1 A2 original order survives questions and changing the selected item",async()=>{
  const {say,read}=await shopper();
  await say(keyboards);
  await say("the last one");
  const details=await say("Is it wireless?");
  expect(details.text).toContain("Bluetooth");
  expect(details.resultPosition).toBe(2);
  const next=await say("I like the first one");
  expect(next.products[0].sku).toBe("KB-FULL");
  expect(next.summary?.results.map(r=>r.selected)).toEqual([true,false]);
  expect((await read()).count).toBe(0);
});

test("A3 A4 selection followed by a request for an addition uses the selected SKU and asks for quantity",async()=>{
  const {say,read}=await shopper();
  await say(keyboards);
  await say("number two");
  expect((await say("Add this to my cart")).text).toContain("How many blue Orbit 75");
  const next=await say("Two please",{quantity:2});
  expect(next.proposal).toMatchObject({sku:"KB-BLUE",quantity:2});
  expect((await read()).count).toBe(0);
});

test.each(["never mind","the fifth one","show me mice","show me headphones","wireless only"])(
  "A1 A3 focus cannot carry through %s into a quantity-only review",async change=>{
    const {say,read}=await shopper();
    await say(keyboards);
    await say("the second one");
    const result=await say(change);
    if (change==="show me mice") expect(result.products[0].category).toBe("mice");
    if (change==="show me headphones") expect(result.products[0].category).toBe("headphones");
    if (change==="wireless only") expect(result.products.map(p=>p.sku)).toEqual(["KB-BLUE"]);
    expect((await say("1")).proposal).toBeUndefined();
    expect((await read()).count).toBe(0);
  });

test("A2 A4 stale results cannot silently change identity",async()=>{
  const {say,read}=await shopper();
  await say(keyboards);
  await pool.query("update variant set revision=revision+1 where sku='KB-BLUE'");
  const result=await say("I like the second one");
  expect(result.text).toMatch(/results have changed/);
  expect((await say("1")).proposal).toBeUndefined();
  expect((await read()).count).toBe(0);
});

test("Q1 Q2 isolate selections across guests, sessions and result expiry",async()=>{
  const {say,auth}=await shopper();
  await say(keyboards);
  const focus=await say("I like the second one");
  for (const other of [await shopper(),await shopper(auth.guest)]) {
    await expect(other.say("1",{},randomUUID(),focus.turnId)).rejects.toMatchObject({status:409});
    expect((await other.say("1")).proposal).toBeUndefined();
  }
  await pool.query("update turn set context=jsonb_set(context,'{resultsUntil}','1') where id=$1",[focus.turnId]);
  expect((await say("1")).proposal).toBeUndefined();
});
test("A3 A4 owner transcript, minimal wire context, clarification replay and lost confirmation",async()=>{
  const {say,auth,requests,read}=await shopper();
  const first=await say(coding);
  const key=randomUUID();
  const pending=await say("Add this to my cart",{},key);
  expect(pending.text).toMatch(/How many blue Orbit 75 keyboards/);
  expect((await say("Add this to my cart",{},key,first.turnId)).text).toBe(pending.text);
  const review=await say("Just one",{quantity:1});
  expect(requests).toHaveLength(6);
  expect(JSON.parse(requests[4]).input).toHaveLength(1);
  expect(JSON.parse(JSON.parse(requests[4]).input[0].content)).toMatchObject({
    words:["just","one"],pending:{position:1,quantity:null}});
  for (const privateValue of [auth.guest,auth.session,pending.turnId,coding,permit.activation])
    expect(requests.join("")).not.toContain(privateValue);
  expect(JSON.stringify((await pool.query("select context,result from turn where id=$1",[pending.turnId])).rows))
    .not.toContain("Add this");
  expect(review.proposal).toMatchObject({sku:"KB-BLUE",quantity:1,unitPrice:"3299.50"});
  expect((await read()).count).toBe(0);
  const operation=randomUUID();
  await confirm(auth,review,operation);
  expect((await lookupAddition(db,auth,operation)).cart.count).toBe(1);
  expect((await confirm(auth,review,operation)).mutation?.replayed).toBe(true);
  await expect(confirm(auth,review)).rejects.toMatchObject({status:409});
  expect((await read()).subtotal).toBe("3299.50");
});

test("A3 resolve product then count, with no implicit first choice",async()=>{
  const {say}=await shopper();
  await say("keyboards");
  expect((await say("Add this to my cart")).text).toMatch(/Which item/);
  expect((await say("The blue one",{colour:"blue"})).text).toMatch(/How many blue Orbit/);
  expect((await say("Two please",{quantity:2})).proposal).toMatchObject({sku:"KB-BLUE",quantity:2});
});

test("A3 quantity then reference, correction invalidates old proof",async()=>{
  const {say,auth}=await shopper();
  await say("mice");
  expect((await say("Add two of those",{quantity:2})).text).toMatch(/Which item/);
  const first=await say("The cheaper option",{relative:"cheapest"});
  expect(first.proposal?.sku).toBe("MS-DESK");
  const other=await say("I meant the other mouse",{relative:"other"});
  expect(other.proposal).toMatchObject({sku:"MS-SWIFT",quantity:2});
  await expect(confirm(auth,first)).rejects.toMatchObject({status:409});
});

test("A3 change a variant on an open review, preserving quantity and hard filters",async()=>{
  const {say,auth}=await shopper();
  await say("keyboard for coding");
  const first=await say("Put one of these in my basket",{quantity:1});
  const next=await say("Actually, make it the black one.",{colour:"black"});
  expect(next.proposal).toMatchObject({sku:"KB-BLACK",quantity:1,unitPrice:"4299.00"});
  await expect(confirm(auth,first)).rejects.toMatchObject({status:409});
  const restricted=await shopper();
  await restricted.say(coding);
  await restricted.say("Add this");
  expect((await restricted.say("one black keyboard",{quantity:1,colour:"black"})).proposal).toBeUndefined();
});

test.each(["Never mind","No, not that one","show me mice"])("A1 A3 drops pending context on %s",async change=>{
  const {say,read}=await shopper();
  await say(coding);
  await say("Add that keyboard");
  const next=await say(change);
  if (change.includes("mice")) expect(next.products[0].category).toBe("mice");
  else expect(next.text).toMatch(/Canceled/);
  expect((await say("Two please",{quantity:2})).proposal).toBeUndefined();
  expect((await read()).count).toBe(0);
});

test.each(["price","stock","cart","expiry"])("A4 revalidates %s during clarification",async change=>{
  const {say,auth,read}=await shopper();
  const list=await say(coding);
  const pending=await say("Add the one you just recommended");
  try {
    if (change==="price") await pool.query("update variant set price_paise=330000,revision=revision+1 where sku='KB-BLUE'");
    if (change==="stock") await pool.query("update variant set stock=1,revision=revision+1 where sku='KB-BLUE'");
    if (change==="cart") await cart.mutate(auth.guest,{kind:"add",key:randomUUID(),sku:"KB-BLUE",quantity:1,
      expected:"0",seenPrice:"3299.50",seenVariantRevision:list.products[0].revision});
    if (change==="expiry") {
      await pool.query("update turn set context=jsonb_set(context,'{draft,until}','1') where id=$1",[pending.turnId]);
      expect((await say("Just one",{quantity:1})).text).toMatch(/expired/);
    } else await expect(say("Just one",{quantity:1})).rejects.toMatchObject({status:409});
    expect((await read()).count).toBe(change==="cart"?1:0);
  } finally {
    if (change==="price" || change==="stock") await publish(db,six);
  }
});

test("Q1 Q2 reset, session and guest isolation, no authority in model output",async()=>{
  const {say,auth,read}=await shopper();
  await say(coding);
  const pending=await say("Add this one");
  for (const other of [await shopper(),await shopper(auth.guest)])
    await expect(other.say("one",{},randomUUID(),pending.turnId)).rejects.toMatchObject({status:409});
  await expect(say("one",{quantity:1,approved:true})).rejects.toMatchObject({code:"INVALID"});
  await reset(db,auth);
  expect((await say("Just one",{},randomUUID(),null)).proposal).toBeUndefined();
  expect((await read()).count).toBe(0);
});

test.each(["“Add one of these”","If it’s available add one","Do not add that","Add two or three"])(
  "A4 reject unsafe instructions %s",async text=>{
    const {say,read}=await shopper();
    await say(coding);
    await say("Add this");
    expect((await say(text,{quantity:1})).proposal).toBeUndefined();
    expect((await read()).count).toBe(0);
  });
