import "server-only";
import {isDeepStrictEqual} from "node:util";
import {and,eq,sql} from "drizzle-orm";
import {z} from "zod";
import {contextSchema,decisionSchema,GuideError,invalid,limits,stale,timeout,turnBody,toolCall,
  type GuideResult,type TurnBody,type ToolCall,type Search} from "@/domain/assistant";
import {interpret} from "@/domain/guide-intent";
import type {Database} from "@/server/db/connection";
import {turns,authorizations} from "@/server/db/schema";
import {cartService} from "@/services/cart";
import {clarification,recognize} from "@/domain/guide-actions";
import {emptySearch} from "@/domain/assistant";
import {issue,recoverTurn} from "./actions";
import {mac} from "@/server/security/guest";
import {active,latest,type Auth} from "./access";
import {reserve,settle,syntheticRates,traffic,type Tx} from "./meter";
import {clarify,checkSize,fakeProvider,payload,unavailable,type Provider,type Input} from "./provider";
import {execute,summarize,type Evidence} from "./tools";

import {guard,closed} from "./campaign";
import type {EvaluationProvider} from "./responses";
type Adapter=Provider|EvaluationProvider;

const question:Evidence={decision:clarify,products:[],
  text:"What are you shopping for? Try “keyboards under ₹4,000” or “show my cart”. I can only read the catalog and your cart."};

async function start(db:Database,auth:Auth,key:string,body:TurnBody,network:string,evaluation:boolean) {
  return cartService(db).owned(auth.guest,async(tx,cart)=>{
    const access=await active(tx,auth);
    const owner=eq(turns.sessionId,access.id);
    const inputMac=mac("turn",JSON.stringify(body));
    await tx.update(turns).set({state:"failed"}).where(and(owner,eq(turns.state,"pending"),
      sql`${turns.createdAt} < clock_timestamp()-interval '15 seconds'`));
    const [old]=await tx.select().from(turns).where(and(owner,eq(turns.requestKey,key)));
    const prior=await latest(tx,access.id,access.now);
    if (old) {
      if (!old.inputMac.equals(inputMac)) throw stale();
      if (old.state==="reset" || z.object({kind:z.enum(["added","proposal","canceled","expired"])}).safeParse(old.result).success) {
        return {recovered:await recoverTurn(tx,cart,old)};
      }
      if (prior?.id!==old.id || old.state!=="done") throw stale();
      return {row:old,replay:true as const,context:contextSchema.parse(old.context)};
    }
    if ((prior?.id??null)!==body.priorTurnId) throw stale();
    const [busy]=await tx.select({id:turns.id}).from(turns).where(and(owner,eq(turns.state,"pending")));
    if (busy) throw new GuideError("BUSY",409,"Another Guide request is in progress. Please wait.");
    const context=prior?contextSchema.parse(prior.context):undefined;
    if (evaluation && access.role!=="owner") throw closed();
    // Resuming with a new isolated identity must not grant another minute/day quota.
    await traffic(tx,access.now,evaluation?"owner-evaluation":access.inviteId,access.role,network);
    if (prior) await tx.update(authorizations).set({state:"canceled"}).where(and(
      eq(authorizations.turnId,prior.id),eq(authorizations.state,"pending")));
    const [row]=await tx.insert(turns).values({sessionId:access.id,requestKey:key,inputMac,state:"pending",
      createdAt:sql`clock_timestamp()`,expiresAt:new Date(Math.min(access.now+1800000,+access.expiresAt))}).returning();
    return {row,replay:false as const,context,revision:cart.revision};
  });
}

async function verify(tx:Tx,auth:Auth,id:string,state="pending") {
  const access=await active(tx,auth);
  const [row]=await tx.select().from(turns).where(and(eq(turns.id,id),eq(turns.sessionId,access.id))).for("update");
  if (!row || row.state!==state || +row.expiresAt<=access.now) throw stale();
  if (state==="pending" && access.now-Number(row.createdAt)>=14000) throw timeout();
  return access;
}

async function dispatch(db:Database,auth:Auth,id:string,provider:Adapter,input:Input,attempt:number,signal:AbortSignal) {
  const live=typeof provider==="function"?undefined:provider;
  if (!live) checkSize(JSON.stringify(payload(input)));
  if (signal.aborted) throw timeout();
  const usageId=await db.transaction(async tx=>{
    const access=await verify(tx,auth,id);
    return reserve(tx,id,attempt,access.role,live?.permit??syntheticRates);
  });
  // A provider never owns a database connection. Timeouts leave the full hold in place.
  let sent=!live;
  const check=()=>db.transaction(async tx=>{
    const access=await verify(tx,auth,id);
    if (!live || access.role!==(auth.browser?"tester":"owner")) throw closed();
    await guard(tx,live.permit,access.now);
  });
  const abort=()=>rejectTimeout(timeout());
  let rejectTimeout:(error:Error)=>void;
  const deadline=new Promise<never>((_,reject)=>{rejectTimeout=reject;});
  try {
    if (signal.aborted) throw timeout();
    signal.addEventListener("abort",abort,{once:true});
    const request=typeof provider==="function" ? provider(structuredClone(input),signal) :
      provider.request(structuredClone(input),signal,check,()=>{sent=true;});
    const reply=await Promise.race([request,deadline]);
    if (!await settle(db,usageId,sent?reply.usage:"undispatched",live?.permit)) throw unavailable();
    if (live && !reply.retryable && (!sent || !reply.output)) throw invalid();
    return reply;
  } catch (error) {
    await settle(db,usageId,sent?undefined:"undispatched",live?.permit);
    if (live && error instanceof GuideError) throw error;
    throw error instanceof GuideError && error.code==="TIMEOUT"?timeout():unavailable();
  } finally {signal.removeEventListener("abort",abort);}
}

async function run(db:Database,auth:Auth,id:string,provider:Adapter,search:Search,intent:ToolCall|null,signal:AbortSignal) {
  let evidence:Evidence|undefined;
  let tools=0,retries=0;
  let callId:string|undefined;
  for (let i=1;i<=limits.calls;i++) {
    const reply=await dispatch(db,auth,id,provider,{intent,evidence:evidence?.decision,callId},i,signal);
    if (reply.retryable) {
      if (++retries>limits.retries) throw unavailable();
      continue;
    }
    const decision=decisionSchema.safeParse(reply.output);
    if (decision.success) {
      const expected=intent?evidence:question;
      if (!expected || !isDeepStrictEqual(expected.decision,decision.data)) throw invalid();
      return expected;
    }
    if (!intent || ++tools>limits.tools) throw invalid();
    await db.transaction(tx=>verify(tx,auth,id));
    callId=reply.callId;
    evidence=await execute(db,auth.guest,search,intent,reply.output);
  }
  throw unavailable();
}

export async function guideTurn(db:Database,auth:Auth,key:string,request:TurnBody,
  provider:Adapter=fakeProvider(),network="local"):Promise<GuideResult> {
  const body=turnBody.parse(request);
  const deadline=AbortSignal.timeout(12000);
  const paid=typeof provider!=="function";
  if (auth.browser && (!paid || provider.permit!==auth.browser.permit)) throw closed();
  const evaluation=paid && !auth.browser;
  const admission=await start(db,auth,z.uuid().parse(key),body,network,evaluation);
  if (admission.recovered) return {...admission.recovered,simulated:!paid};
  const {row,replay,context}=admission;
  try {
    const action=recognize(body.message,context?.refs??[],context?.terms);
    if (evaluation && action) throw closed(); // Q6 is read-only even for a direct shopper command.
    if (action && !replay) {
      const previous=context??{search:emptySearch,refs:[]};
      if (action.direct) return {...await issue(db,auth,row,body,previous,admission.revision),simulated:!paid};
      const proposal=await run(db,auth,row.id,provider,previous.search,{name:"propose_add",args:action.args},deadline);
      if (!proposal.terms) throw invalid();
      return {...await issue(db,auth,row,body,previous,admission.revision,proposal.terms),simulated:!paid};
    }
    const {search,call}=replay
      ? {search:context.search,call:z.object({call:toolCall.nullable()}).parse(row.result).call}
      : interpret(body.message,context);
    const decision=replay ? z.object({decision:decisionSchema}).parse(row.result).decision : (await run(db,auth,row.id,provider,search,call,deadline)).decision;
    // Resolve facts again after the provider wait, including on response-loss recovery.
    await db.transaction(tx=>verify(tx,auth,row.id,replay?"done":"pending"));
    const current=call?await execute(db,auth.guest,search,call,call):{...question,text:clarification(body.message,context?.refs??[])};
    if (!isDeepStrictEqual(current.decision,decision)) throw stale();
    const listing=call?.name==="search_products" || call?.name==="get_variant";
    const refs=listing?decision.skus:context?.refs??[];
    const terms=listing?current.products.map(({sku,variantId,stock,price,revision,name,facts})=>({
      sku,variantId,stock,price,revision,name,option:facts.find(f=>f.startsWith("Colour "))?.slice(7),
    })):context?.terms;
    await db.transaction(async tx=>{
      await verify(tx,auth,row.id,replay?"done":"pending");
      if (!replay) {
        await tx.update(turns).set({state:"done",result:{decision,call},context:{search,refs,terms}}).where(eq(turns.id,row.id));
      }
    });
    return {turnId:row.id,kind:decision.kind,products:current.products,text:current.text,simulated:!paid,
      expiresAt:row.expiresAt.toISOString(),summary:summarize({search,refs,terms})};
  } catch (error) {
    if (!replay) await db.update(turns).set({state:"failed"}).where(and(eq(turns.id,row.id),eq(turns.state,"pending")));
    throw error;
  }
}
