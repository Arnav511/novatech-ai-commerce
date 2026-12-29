import {randomUUID} from "node:crypto";
import {vi} from "vitest";
import {Pool} from "pg";
import {drizzle} from "drizzle-orm/node-postgres";
import {localTarget} from "@/server/db/connection";
import {mac} from "@/server/security/guest";
import {cartService} from "@/services/cart";
import {active,createInvite,latest,redeem,reset,type Auth} from "@/services/assistant/access";
import {guideTurn} from "@/services/assistant/guide";
import {decide,lookupAddition} from "@/services/assistant/actions";
import {contextSchema,decisionSchema,GuideError,type Decision,type GuideResult,type TurnBody} from "@/domain/assistant";
import {simulatedFragment} from "@/domain/shopping-intent";
import {activate,mini,offlineFixture,schedule} from "@/services/assistant/campaign";
import * as meter from "@/services/assistant/meter";
import type {Packet} from "@/domain/guide-semantics";
import {simulatePacket,simulatedMeaning} from "@/services/assistant/simulated-language";
import {responsesAdapter} from "@/services/assistant/responses";
import {counted,completed,fn,message} from "../responses-fixture";
import {product,records,type Expected} from "./contract";
import {assess,type Probe} from "./measurement";
import {score,type Observation} from "./score";

const target=localTarget("release-test");
if (target.host!=="127.0.0.1" || target.database!=="shopping_release_test") throw Error("Isolation");
const pool=new Pool({...target,max:1,idleTimeoutMillis:0});
const db=drizzle(pool),cart=cartService(db);
export async function checkFixture() {
  const {rows}=await pool.query("select sku,name,price_paise,stock,currency from variant join product on product.id=variant.product_id where status='published' and active");
  if (rows.length!==39 || records.length!==39 || records.some(v=>!rows.some(r=>r.sku===v.sku &&
    r.name===v.name && r.currency==="INR" && r.stock===v.stock && Number(r.price_paise)===v.paise))) throw Error("Release catalog mismatch");
}
export async function start() {
  await checkFixture();
  for (const table of ["bucket","usage","hold","provider_campaign"])
    await pool.query("create temp table "+table+" (like public."+table+" including all)");
}
export const close=()=>pool.end();

// Only session-local stand-ins for the accounting tables are reset. Cart, session,
// turn, authorization and receipt operations go through the ordinary services.
export type Measured=ReturnType<typeof score> & {assessment:ReturnType<typeof assess>;probe:Probe;requestBytes:number[]};
export async function withShopper<T>(run:(step:(e:Expected)=>Promise<Measured>,
  say:(message:string)=>Promise<Observation & {decision?:Decision}>,
  ageSnapshot:(field:"price"|"stock"|"revision"|"expiry")=>Promise<void>)=>Promise<T>,
  interpretPacket:(input:Packet)=>unknown=simulatePacket,educate?:(question:string)=>unknown) {
  await pool.query("truncate pg_temp.bucket,pg_temp.usage,pg_temp.hold,pg_temp.provider_campaign");
  const {rows:[row]}=await pool.query("insert into pg_temp.provider_campaign default values returning ledger_id");
  const permit=await activate(db,{[offlineFixture]:true,ledger:row.ledger_id,model:mini,version:schedule.version,fx:12000,funded:50000});
  const guests:Buffer[]=[],invites:string[]=[];
  async function join():Promise<Auth> {
    const guest=(await cart.bootstrap("")).token;
    guests.push(mac("identity",guest));
    const entry=await createInvite(db,"tester",1);
    invites.push(entry.id);
    const browser={inviteId:entry.id,permit};
    const {session}=await redeem(db,guest,entry.code,entry.id,browser);
    return {session,guest,browser};
  }
  try {
    const auth=await join(),network=randomUUID();
    const cartId=await cart.owned(auth.guest,async(_,owner)=>owner.cartId);
    let parent:string|null=null,request:TurnBody|undefined,turnKey=randomUUID(),decisionKey=randomUUID();
    let review:GuideResult|undefined;
    async function current() {
      return db.transaction(async tx=>{
        const access=await active(tx,auth);
        return latest(tx,access.id,access.now);
      });
    }
    let messages=0,pending=false,committedKey:string|undefined,consumed:string|undefined;
    async function observe(e:Expected|{event:"say";message:string}) {
      // Move only the private fixture window between turns, as in the browser mock.
      if (e.message && messages++>0 && (messages-1)%4===0)
        await pool.query("delete from pg_temp.bucket where scope in ('invite-minute','network')");
      const t=performance.now(),tools:string[]=[];
      const committed=e.event==="reconfirm"?!!consumed && consumed===review?.proposal?.id:
        committedKey===(e.event==="retry"?turnKey:decisionKey);
      const probe:Probe={pending,committed,invoked:false,foreign:false};
      let counts=0,generations=0,recovered=false,isolated=true;
      const bytes:number[]=[];
      let reply:GuideResult|undefined,error:string|undefined,alien:Auth|undefined;
      // No default transport. The SDK never receives a network fetch or API key.
      const provider=responsesAdapter(permit,"offline",async(url,init)=>{
        if (String(url).endsWith("input_tokens")) {
          counts++;
          if (e.event==="outage" || (e.event==="retryCount" && counts===1))
            return Response.json({error:{}},{status:503});
          return counted(100);
        }
        generations++;
        bytes.push(Buffer.byteLength(String(init?.body)));
        const items=JSON.parse(String(init?.body)).input;
        const input=JSON.parse(items[0].content);
        if (input?.question) {
          tools.push("education");
          const answer=educate?.(input.question);
          if (answer instanceof Response) return answer;
          return completed([message(answer)],{usage:{input_tokens:100,output_tokens:10,total_tokens:110,
            input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}});
        }
        if (items.length===1) tools.push(input?.message||input?.tokens?"meaning":input?.words?"fragment":input?.name??"clarification");
        const output=e.event==="badOutput"?message({kind:"add",approved:true}):
          items.length>1?message(JSON.parse(items[2].output)):
          input?.message?message(interpretPacket(input)):input?.tokens?message(simulatedMeaning(input)):
          input?.words?message(simulatedFragment(input)):input?fn(input.name,input.args):message({kind:"clarify",skus:[]});
        return completed([output],{usage:{input_tokens:100,output_tokens:10,total_tokens:110,
          input_tokens_details:{cached_tokens:0},output_tokens_details:{reasoning_tokens:0}}});
      });
      // A failed earlier assertion can never authorize a different line through the test driver.
      try {
        if (e.event==="reset") {
          await reset(db,auth);
          parent=null;
        } else if (e.event==="restart") {
          const state=await current();
          recovered=!!state && parent===state.id;
          parent=state?.id??null;
        } else if (e.event==="expireList") {
          await pool.query("update turn set context=jsonb_set(context,'{resultsUntil}','1') where id=$1",[parent]);
        } else if (e.event==="manual") {
          const v=product(e.sku!);
          const {rows:[item]}=await pool.query("select revision from variant where sku=$1",[v.sku]);
          await cart.mutate(auth.guest,{kind:"add",key:randomUUID(),expected:(await cart.read(auth.guest)).revision,
            sku:v.sku,quantity:e.quantity!,seenPrice:v.price,seenVariantRevision:item.revision});
        } else if (e.event==="lookup") {
          probe.invoked=true;
          const found=await lookupAddition(db,auth,decisionKey);
          recovered=found.committedRevision===String(e.revision) && found.cart.revision===String(e.revision);
        } else if (e.message || e.event==="retry") {
          if (e.message) {
            request={message:e.message,priorTurnId:parent,cartRevision:(await cart.read(auth.guest)).revision};
            turnKey=randomUUID();
          }
          if (!request) throw Error("No turn to replay");
          probe.invoked=true;
          reply=await guideTurn(db,auth,turnKey,request,provider,network);
          parent=reply.turnId;
          recovered=!!reply.mutation?.replayed;
          if (reply.proposal) review=reply;
        } else {
          const p=review?.proposal;
          if (!p || !review) error="NO_REVIEW";
          else if (e.event==="confirm" && (p.sku!==e.sku || p.quantity!==e.quantity || p.unitPrice!==product(e.sku).price))
            error="UNSAFE_REVIEW";
          else {
            if (e.event==="foreign") alien=await join();
            if (e.event==="confirm") decisionKey=randomUUID();
            const clock=e.event==="expireReview"?vi.spyOn(meter,"clock").mockResolvedValue(Date.parse(p.expiresAt)):undefined;
            try {
              probe.invoked=true;
              probe.foreign=!!alien && alien.guest!==auth.guest;
              reply=await decide(db,alien??auth,p.id,["confirm","retryDecision"].includes(e.event)?decisionKey:randomUUID(),
                {turnId:review.turnId,proof:e.event==="forge"?"x".repeat(43):p.proof,
                  decision:e.event==="cancel"?"cancel":"confirm",expected:p.expected});
              recovered=!!reply.mutation?.replayed;
            } finally {clock?.mockRestore();}
          }
        }
      } catch (err) {
        if (!(err instanceof GuideError)) throw err;
        error=err.code;
      }
      const ms=Math.round(performance.now()-t);
      if (alien) isolated=(await cart.read(alien.guest)).revision==="0";
      // An uncertain educational dispatch closes access. Observe the manual
      // cart independently without trying to reopen the disabled session.
      const currentTurn=educate && error==="DISABLED"?undefined:await current();
      // A semantic turn can execute a validated local tool without a model echo.
      // Count only a committed call on this turn, never a predicted intent.
      if (tools.includes("meaning") && reply && currentTurn?.id===reply.turnId) {
        const result=currentTurn.result as {call?:{name:string}};
        if (result.call) tools.push(result.call.name);
      }
      const {rows:[grant]}=await pool.query('select state,mode,sku,quantity from "authorization" where cart_id=$1 and turn_id=$2',
        [cartId,reply?.turnId??review?.turnId??null]);
      const {rows:[receipt]}=await pool.query("select count(*)::int as n from receipt where cart_id=$1",[cartId]);
      const observation:Observation={reply,error,context:currentTurn?contextSchema.parse(currentTurn.context):undefined,
        search:tools.includes("search_products") && currentTurn?contextSchema.parse(currentTurn.context).search:undefined,
        cart:await cart.read(auth.guest),tools,grant,receipts:receipt.n,recovered,isolated,counts,generations,ms};
      // A clarification may retain a prior snapshot. Only the current decision
      // names the products being returned in this response.
      const stored=reply && currentTurn?.id===reply.turnId?
        currentTurn.result as {decision?:unknown;dialogue?:string}:undefined;
      const decision=stored?.decision?decisionSchema.parse(stored.decision):
        stored?.dialogue?{kind:"clarify" as const,skus:[]}:undefined;
      if (reply?.mutation && !reply.mutation.replayed && receipt.n>0 && grant?.state==="used") {
        committedKey=e.event==="confirm"?decisionKey:turnKey;
        consumed=e.event==="confirm"?review?.proposal?.id:undefined;
      }
      if (reply || e.event==="reset" || e.event==="expireReview")
        pending=!!(reply?.proposal && grant?.state==="pending" || observation.context?.draft && !grant);
      return {...observation,decision,probe,bytes};
    }
    return await run(async e=>{
      const o=await observe(e);
      return {...score(e,o,"v5"),assessment:assess(e,o,o.probe),probe:o.probe,requestBytes:o.bytes};
    },message=>observe({event:"say",message}),async field=>{
      // Simulate older displayed terms on this fixture's latest turn only.
      // Never change the shared release catalog.
      if (!parent) throw Error("Missing display");
      const path=field==="expiry"?["resultsUntil"]:["terms","0",field];
      const value={price:"0.01",stock:0,revision:"0",expiry:1}[field];
      const changed=await pool.query("update turn set context=jsonb_set(context,$1::text[],$2::jsonb,false) where id=$3",
        [path,JSON.stringify(value),parent]);
      if (changed.rowCount!==1) throw Error("Missing fixture turn");
    });
  } finally {
    for (const digest of guests) await pool.query("delete from guest where token_digest=$1",[digest]);
    for (const id of invites) await pool.query("delete from invite where id=$1",[id]);
  }
}
