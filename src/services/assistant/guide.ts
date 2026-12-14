import "server-only";
import {isDeepStrictEqual} from "node:util";
import {and,eq,sql} from "drizzle-orm";
import {z} from "zod";
import {contextSchema,decisionSchema,GuideError,invalid,limits,stale,timeout,turnBody,toolCall,
  type Candidate,type Context,type GuideResult,type TurnBody,type ToolCall,type Search} from "@/domain/assistant";
import {describeChoice,familyOf,forgetChoice,questionField,selectedVariant,variantChoice} from "@/domain/guide-context";
import {interruption,languageInput,resolveMeaning,topic,type Topic} from "@/domain/guide-language";
import {isReadOnlyReference} from "@/domain/guide-selection";
import {allChoices,askForMissing,cancels,inspectReference,resolveFragment,selectedQuantity,shoppingFrame,type Frame} from "@/domain/shopping-intent";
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
import {eligible,execute,summarize,type Evidence} from "./tools";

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
    let context=prior?contextSchema.parse(prior.context):undefined;
    if (context?.resultsUntil && context.resultsUntil<=access.now) context={search:context.search,refs:[]};
    if (evaluation && access.role!=="owner") throw closed();
    // Resuming with a new isolated identity must not grant another minute/day quota.
    await traffic(tx,access.now,evaluation?"owner-evaluation":access.inviteId,access.role,network);
    if (prior && context) {
      const [superseded]=await tx.update(authorizations).set({state:"canceled"}).where(and(
        eq(authorizations.turnId,prior.id),eq(authorizations.state,"pending"))).returning();
      // Only an outstanding review or an unfinished clarification can continue.
      // Consumed, expired, cleared or cancelled proposals cannot supply fields.
      if (superseded && allChoices(context).some(t=>t.sku===superseded.sku)) {
        context.draft={kind:"add",origin:context.draft?.origin??prior.id,until:+superseded.expiresAt,
          cartRevision:String(superseded.cartRevision),target:superseded.sku,quantity:superseded.quantity};
      } else if (!superseded && !z.object({dialogue:z.literal("missing")}).safeParse(prior.result).success) {
        delete context.draft;
      }
    }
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

type Turn=typeof turns.$inferSelect;
const dialogue=z.enum(["missing","cancel","unclear","expired"]);
function conversationalReply(row:Turn,context:Context,reason:z.infer<typeof dialogue>,paid:boolean):GuideResult {
  const text=reason==="missing"?askForMissing(context):
    reason==="cancel"?"Canceled. Your cart is unchanged.":
    reason==="expired"?"That selection expired. Please choose the item again.":
    "I couldn’t identify a single addition. Please choose one item and tell me how many you’d like.";
  return {turnId:row.id,kind:"clarify",products:[],text,simulated:!paid,
    expiresAt:row.expiresAt.toISOString(),summary:summarize(context)};
}

async function conversation(db:Database,auth:Auth,row:Turn,body:TurnBody,previous:Context,
  revision:bigint,provider:Adapter,signal:AbortSignal,frame?:Frame,local?:{target:string|null;quantity:number|null;family?:string}) {
  const context=forgetChoice(previous);
  const finish=async(reason:z.infer<typeof dialogue>)=>{
    if (reason!=="missing") delete context.draft;
    await db.transaction(async tx=>{
      const access=await verify(tx,auth,row.id);
      if (context.draft && context.draft.until<=access.now) throw stale();
      await tx.update(turns).set({state:"done",result:{dialogue:reason},context}).where(eq(turns.id,row.id));
    });
    return conversationalReply(row,context,reason,typeof provider!=="function");
  };
  if (!frame && !local) return finish("cancel");
  if (previous.draft && previous.draft.until<=Date.now()) return finish("expired");
  if ((previous.draft && previous.draft.cartRevision!==String(revision)) ||
      (body.cartRevision!==undefined && body.cartRevision!==String(revision))) throw stale();

  // Same reservation, dispatch gates, exact input counting and deadline as
  // discovery. The extractor has no tools and cannot produce a write command.
  let fields:{target:string|null;quantity:number|null;family?:string}|undefined=local;
  if (frame) {
    let reply;
    for (let i=1;i<=Math.min(limits.calls,1+limits.retries);i++) {
      reply=await dispatch(db,auth,row.id,provider,{intent:null,frame},i,signal);
      if (!reply.retryable) break;
    }
    if (!reply || reply.retryable) throw unavailable();
    fields=resolveFragment(previous,frame,reply.output);
  }
  if (!fields) return finish("unclear");
  const family=fields.family??familyOf(body.message,previous)??previous.family??previous.draft?.family;
  if (family && !/\b(?:black|blue|white|red|first|second|third|fourth|fifth|last)\b/i.test(body.message)) {
    const chosen=selectedVariant(previous,family);
    fields=chosen?{target:chosen,quantity:fields.quantity}:{target:null,family,quantity:fields.quantity};
  }
  context.draft={kind:"add",origin:previous.draft?.origin??row.id,cartRevision:String(revision),
    until:previous.draft?.until??Math.min(+row.createdAt+300000,+row.expiresAt,previous.resultsUntil??Infinity),...fields};
  if (!fields.target || !fields.quantity) return finish("missing");
  const call={name:"propose_add" as const,args:{sku:fields.target,quantity:fields.quantity}};
  const {terms}=await execute(db,auth.guest,context.search,call,call);
  if (!terms) throw invalid();
  return {...await issue(db,auth,row,body,context,revision,terms),simulated:typeof provider==="function"};
}

const focusOutcome=z.enum(["selected","ambiguous","stale"]);

// Read-only selection always follows the order of the original cards. Requery
// catalog facts by identity without treating a new ranking as the old list.
async function focusReply(db:Database,auth:Auth,row:Turn,prior:Context,sku:string|null,paid:boolean,
  field?:Topic,replay?:z.infer<typeof focusOutcome>,family?:string,message=""):Promise<GuideResult> {
  let context=forgetChoice(prior);
  const shown=prior.terms??[];
  let outcome=replay??(sku?"selected":"ambiguous");
  let product:Candidate|undefined;
  if (outcome==="selected") {
    const {products:current,alternatives}=await eligible(db,prior.search);
    const unchanged=shown.length===prior.refs.length && shown.every((term,i)=>
      term.sku===prior.refs[i] && current.some(c=>c.sku===term.sku && isDeepStrictEqual(reference(c),term)));
    const selected=allChoices(prior).find(t=>t.sku===sku);
    if (unchanged && selected) product=[...current,...alternatives].find(c=>c.sku===sku && isDeepStrictEqual(reference(c),selected));
    if (product) {
      context.focus=product.sku;
      context.family=family;
      const old=prior.focus??prior.inspected;
      context.previous=old && old!==sku?old:prior.previous;
      context.inspected=field || /^(?:show|inspect|tell me)\b/i.test(message)?product.sku:prior.inspected;
    }
    else {
      if (replay) throw stale();
      outcome="stale";
      context={search:prior.search,refs:[]};
    }
  }
  await db.transaction(async tx=>{
    const access=await verify(tx,auth,row.id,replay?"done":"pending");
    if (context.resultsUntil && context.resultsUntil<=access.now) throw stale();
    if (!replay) await tx.update(turns).set({state:"done",context:contextSchema.parse(context),
      result:{focusOutcome:outcome,field}}).where(eq(turns.id,row.id));
  });
  const selected=allChoices(prior).find(t=>t.sku===product?.sku);
  const index=selected?shown.findIndex(t=>t.product===selected.product):-1;
  const position=index<0?undefined:index+1;
  const text=product?
    describeChoice(product,index+1,selected?.option,field,family):
    outcome==="stale"?"Those results have changed. Search again to see current options.":
      "Which item did you mean? Choose a result number or name from the latest list.";
  return {kind:product?"matches":"clarify",turnId:row.id,expiresAt:row.expiresAt.toISOString(),simulated:!paid,
    resultPosition:position,products:product?[product]:[],text,summary:summarize(context)};
}

function reference({sku,variantId,stock,price,revision,name,facts,id,category,connections}:Candidate) {
  return {sku,variantId,stock,price,revision,name,product:id,category,connections,option:facts.find(f=>f.startsWith("Colour "))?.slice(7)};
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
    if (replay) {
      const focus=z.object({focusOutcome,field:topic.optional()}).safeParse(row.result);
      if (focus.success) return focusReply(db,auth,row,context,context.focus??null,paid,focus.data.field,focus.data.focusOutcome,context.family);
      const stored=z.object({dialogue}).safeParse(row.result);
      if (stored.success) return conversationalReply(row,context,stored.data.dialogue,paid);
    }
    const action=recognize(body.message,context?.refs??[],context?.terms);
    if (evaluation && action) throw closed(); // Q6 is read-only even for a direct shopper command.
    if (action && !replay) {
      const previous=forgetChoice(context??{search:emptySearch,refs:[]});
      const family=context && !action.direct && action.byReference && familyOf(body.message,context);
      if (family) return await conversation(db,auth,row,body,context!,admission.revision,provider,deadline,undefined,
        {target:null,quantity:action.args.quantity,family});
      if (action.direct) return {...await issue(db,auth,row,body,previous,admission.revision),simulated:!paid};
      const proposal=await run(db,auth,row.id,provider,previous.search,{name:"propose_add",args:action.args},deadline);
      if (!proposal.terms) throw invalid();
      return {...await issue(db,auth,row,body,previous,admission.revision,proposal.terms),simulated:!paid};
    }
    let next=interpret(body.message,context);
    let interpreted=false;
    if (!evaluation && !replay && next.call?.name!=="read_cart") {
      let prior:Context=context??{search:emptySearch,refs:[]};
      // An inspection hint is untrusted and never enters direct recognition.
      // It can point only to a displayed SKU or the selected sibling.
      if (body.inspectedSku && (prior.refs.includes(body.inspectedSku) || prior.focus===body.inspectedSku)) {
        const last=prior.focus??prior.inspected;
        prior={...forgetChoice(prior),inspected:body.inspectedSku,
          previous:last!==body.inspectedSku?last:prior.previous};
      }
      const text=body.message;
      const draft=(target:string|null,quantity:number|null,family?:string)=>
        conversation(db,auth,row,body,prior,admission.revision,provider,deadline,undefined,{target,quantity,family});
      const focus=(sku:string|null,field?:Topic,family?:string)=>
        focusReply(db,auth,row,prior,sku,paid,field,undefined,family,text);
      // Negative preferences replace the colour constraint, not the entire search.
      const reject=/^(?:i )?(?:do not|don['’]?t|dont) want (?:the )?(black|white|red|blue)(?: one)?[.!]?$/i.exec(text);
      if (reject && prior.search.category) {
        next=interpret("without "+reject[1]+" instead",prior);
      } else if (cancels(text) || /\b(?:never\s*mind|forget (?:that|it)|cancel|something else)\b/i.test(text)
        || /\b(?:do not|don['’]?t|dont|never) (?:add|put|include)\b/i.test(text)) {
        return await conversation(db,auth,row,body,prior,admission.revision,provider,deadline);
      } else if (!interruption(text)) {
        const variant=variantChoice(text,prior);
        if (variant!==undefined)
          return await (variant && prior.draft?draft(variant,prior.draft.quantity):focus(variant));
        // A question about a property can also parse as a valid search
        // ("is it blue?"). Do not replace the list in that case.
        const field=questionField(text);
        const sku=inspectReference(text,prior);
        if (sku) {
          const family=familyOf(text,prior);
          const specific=family && selectedVariant(prior,family);
          if (prior.draft && !isReadOnlyReference(text)) return await draft(specific||sku,prior.draft.quantity);
          return await focus(specific||sku,field,specific?undefined:family??
            (sku===prior.focus && field?prior.family:undefined));
        }
        // A failed demonstrative cannot turn into a fresh category query.
        if (sku===null && next.call) return await focus(null);
        if (next.call?.name==="get_variant") return await focus(next.call.args.sku);
        const quantity=selectedQuantity(text);
        if (prior.focus && quantity && !prior.draft)
          return await draft(prior.family?null:prior.focus,quantity,prior.family);
        // Unambiguous search and cart fragments keep their bounded fast paths.
        if (!next.call && prior.search.category) {
          const fresh=interpret(text);
          if (fresh.search.category && fresh.search.category!==prior.search.category) next=fresh;
        }
        if (field && /\b(it|this|that|its)\b/i.test(text)) next={search:prior.search,call:null};
        const frame=shoppingFrame(text,prior);
        const correction=prior.draft && /\b(actually|instead|make|change|switch|meant)\b/i.test(text);
        if (frame && (!next.call || correction) && !isReadOnlyReference(text.replace(/\?$/,"")))
          return await conversation(db,auth,row,body,prior,admission.revision,provider,deadline,frame);

        if (!next.call) {
          const language=!quantity && languageInput(text,prior);
          if (language) {
            let reply;
            for (let i=1;i<=Math.min(limits.calls,1+limits.retries);i++) {
              reply=await dispatch(db,auth,row.id,provider,{intent:null,language},i,deadline);
              if (!reply.retryable) break;
            }
            if (!reply || reply.retryable) throw unavailable();
            const route=resolveMeaning(language,reply.output,prior);
            if (route.kind==="focus") {
              const family=familyOf(text,prior);
              const specific=family && selectedVariant(prior,family);
              return await focus(specific||route.target,route.field,specific?undefined:family??
                (route.field && route.target===prior.focus?prior.family:undefined));
            }
            if (route.kind==="draft") return await draft(route.target,route.quantity);
            if (route.kind==="search") next=route.result;
            // Interpretation replaces the tool echo. Never start a second retry budget.
            interpreted=true;
          }
          if (sku===null && !next.call && prior.refs.length) return await focus(null);
        }
      } else if (!next.call) {
        // Clear unsafe or interrupted action state locally, including prior focus.
        interpreted=true;
      }
    }
    const {search,call}=replay
      ? {search:context.search,call:z.object({call:toolCall.nullable()}).parse(row.result).call}
      : next;
    const planned=replay ? z.object({decision:decisionSchema}).parse(row.result).decision : interpreted?undefined:
      (await run(db,auth,row.id,provider,search,call,deadline)).decision;
    // Resolve facts again after the provider wait, including on response-loss recovery.
    await db.transaction(tx=>verify(tx,auth,row.id,replay?"done":"pending"));
    const current=call?await execute(db,auth.guest,search,call,call):{...question,text:clarification(body.message,context?.refs??[])};
    const decision=planned??current.decision;
    if (!isDeepStrictEqual(current.decision,decision)) throw stale();
    const listing=call?.name==="search_products" || call?.name==="get_variant";
    const refs=listing?decision.skus:context?.refs??[];
    const terms=listing?current.products.map(reference):context?.terms;
    const alternatives=listing?current.alternatives?.map(reference):context?.alternatives;
    const snapshot=contextSchema.parse({...(call?.name==="read_cart" && context?{...context,draft:undefined}:{}),
      search,refs,terms,alternatives,resultsUntil:listing?+row.expiresAt:context?.resultsUntil});
    await db.transaction(async tx=>{
      await verify(tx,auth,row.id,replay?"done":"pending");
      if (!replay) {
        await tx.update(turns).set({state:"done",result:{decision,call},context:snapshot}).where(eq(turns.id,row.id));
      }
    });
    return {turnId:row.id,kind:decision.kind,products:current.products,text:current.text,simulated:!paid,
      expiresAt:row.expiresAt.toISOString(),summary:summarize(snapshot)};
  } catch (error) {
    if (!replay) await db.update(turns).set({state:"failed"}).where(and(eq(turns.id,row.id),eq(turns.state,"pending")));
    throw error;
  }
}
