import "server-only";
import {timedTurn,timer,record,requireTime,type Monitor} from "./timing";
import {isDeepStrictEqual} from "node:util";
import {and,eq,sql} from "drizzle-orm";
import {z} from "zod";
import {contextSchema,decisionSchema,GuideError,invalid,limits,stale,timeout,turnBody,toolCall,
  recommendation,type Recommendation,type Context,type GuideResult,type TurnBody,type ToolCall,type Search} from "@/domain/assistant";
import {card,explain,factText,type Verified} from "@/domain/recommendation";
import {adjustment,coherent,globalPreferences} from "@/domain/shopping-adjustments";
import {lessons,type Concept} from "@/domain/guide-expertise";
import {checkedLesson,lessonPlan,mentionsCatalog,offlineText,type Lesson} from "@/domain/guide-education";
import {catalog} from "@/server/db/catalog";
import {formatPrice} from "@/domain/discovery";
import {paise} from "@/domain/catalog";
import {describeChoice,describePair,familyOf,forgetChoice,questionField,selectedVariant,variantChoice} from "@/domain/guide-context";
import {topic,type Topic} from "@/domain/guide-language";
import {intent,packet,proposedCount,type Interpretation} from "@/domain/guide-semantics";
import {comparisonRequest,resolveReference} from "@/domain/guide-reference";
import {reviewSearch} from "@/domain/requirement-fidelity";
import {diagnostic,type Evidence as DiagnosticEvidence} from "@/domain/guide-diagnostic";
import {isReadOnlyReference,pointsAtChoice,readOnlySelection} from "@/domain/guide-selection";
import {allChoices,askForMissing,cancels,inspectReference,resolveFragment,selectedQuantity,shoppingFrame,type Frame} from "@/domain/shopping-intent";
import {categories,interpret} from "@/domain/guide-intent";
import type {Database} from "@/server/db/connection";
import {turns,authorizations} from "@/server/db/schema";
import {cartService} from "@/services/cart";
import {clarification,recognize} from "@/domain/guide-actions";
import {emptySearch} from "@/domain/assistant";
import {issue,recoverTurn} from "./actions";
import {mac} from "@/server/security/guest";
import {active,latest,type Auth} from "./access";
import {reserve,settle,syntheticRates,traffic,type Tx} from "./meter";
import {clarify,checkSize,fakeProvider,payload,unavailable,type Provider,type Input,type Reply} from "./provider";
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
      if (!isDeepStrictEqual(prior.context,old.context)) throw stale();
      return {row:old,replay:true as const,context:contextSchema.parse(old.context)};
    }
    if ((prior?.id??null)!==body.priorTurnId) throw stale();
    const [busy]=await tx.select({id:turns.id}).from(turns).where(and(owner,eq(turns.state,"pending")));
    if (busy) throw new GuideError("BUSY",409,"Another Guide request is in progress. Please wait.");
    let context=prior?contextSchema.parse(prior.context):undefined;
    const expired=!!context?.resultsUntil && context.resultsUntil<=access.now;
    if (expired && context) context={search:context.search,preferences:context.preferences,refs:[]};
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
      context:context && !evaluation && !recognize(body.message,context.refs,context.terms)?
        {search:context.search,preferences:context.preferences,refs:[],unresolved:true}:null,
      createdAt:sql`clock_timestamp()`,expiresAt:new Date(Math.min(access.now+1800000,+access.expiresAt))}).returning();
    return {row,replay:false as const,context,revision:cart.revision,expired};
  });
}

async function verify(tx:Tx,auth:Auth,id:string,state="pending") {
  requireTime("commit");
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
  requireTime("reserve");
  const reserved=timer("reserve");
  const usageId=await db.transaction(async tx=>{
    const access=await verify(tx,auth,id);
    return reserve(tx,id,attempt,access.role,live?.permit??syntheticRates);
  });
  reserved({usageId,attempt});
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
  async function finish(reply?:Reply) {
    const end=timer("settle");
    try {
      const known=await settle(db,usageId,sent?reply?.usage:"undispatched",live?.permit);
      end({usageId,attempt,settlement:!known?"uncertain":sent?"metered":"undispatched"});
      return known;
    } catch {
      end({usageId,attempt,failure:"settlement"});
      throw unavailable();
    }
  }
  let reply:Reply;
  try {
    if (signal.aborted) throw timeout();
    signal.addEventListener("abort",abort,{once:true});
    requireTime("count");
    const request=typeof provider==="function" ? provider(structuredClone(input),signal) :
      provider.request(structuredClone(input),signal,check,()=>{sent=true;});
    reply=await Promise.race([request,deadline]);
  } catch (error) {
    await finish();
    if (live && error instanceof GuideError) throw error;
    throw error instanceof GuideError && error.code==="TIMEOUT"?timeout():unavailable();
  } finally {signal.removeEventListener("abort",abort);}
  // A validation or deadline failure after settlement must never resettle a row.
  if (!await finish(reply)) throw unavailable();
  requireTime("commit");
  if (live && (reply.retryable?sent:!sent || !reply.output)) throw invalid();
  return reply;
}

async function run(db:Database,auth:Auth,id:string,provider:Adapter,search:Search,intent:ToolCall|null,signal:AbortSignal,
  preferences?:Context["preferences"]) {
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
    evidence=await execute(db,auth.guest,search,intent,reply.output,preferences).finally(timer("catalog"));
    // Browser reads need no model echo. Re-read and compare the decision below.
    // Retain the quote handshake and the historical evaluation protocol.
    if (auth.browser && intent.name!=="propose_add") return evidence;
  }
  throw unavailable();
}

type Turn=typeof turns.$inferSelect;
const dialogue=z.enum(["missing","cancel","unclear","expired"]);
function conversationalReply(row:Turn,context:Context,reason:z.infer<typeof dialogue>,paid:boolean):GuideResult {
  const item=reason==="missing" && context.draft?.quantity===null?
    allChoices(context).find(t=>t.sku===context.draft?.target):undefined;
  const text=reason==="missing"?askForMissing(context):
    reason==="cancel"?"Canceled. Your cart is unchanged.":
    reason==="expired"?"That selection expired. Please choose the item again.":
    "I couldn’t identify a single addition. Please choose one item and tell me how many you’d like.";
  return {turnId:row.id,kind:"clarify",products:[],text,simulated:!paid,
    missingQuantity:item?.name && item.option?{sku:item.sku,name:item.name,option:item.option}:undefined,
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
    }).finally(timer("persist"));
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
  const {terms}=await execute(db,auth.guest,context.search,call,call).finally(timer("catalog"));
  if (!terms) throw invalid();
  return {...await issue(db,auth,row,body,context,revision,terms).finally(timer("persist")),simulated:typeof provider==="function"};
}

const focusOutcome=z.enum(["selected","ambiguous","stale"]);

// Read-only selection always follows the order of the original cards. Requery
// catalog facts by identity without treating a new ranking as the old list.
async function focusReply(db:Database,auth:Auth,row:Turn,prior:Context,sku:string|null,paid:boolean,
  field?:Topic,replay?:z.infer<typeof focusOutcome>,family?:string,message="",other?:string):Promise<GuideResult> {
  let context=forgetChoice(prior);
  const shown=prior.terms??[];
  let outcome=replay??(sku?"selected":"ambiguous");
  let product:Verified|undefined,comparison:Verified|undefined;
  if (outcome==="selected") {
    const {products:models,alternatives}=await eligible(db,prior.search,undefined,60,prior.preferences).finally(timer("catalog"));
    const current=[...models,...alternatives];
    const unchanged=shown.length===prior.refs.length && shown.every((term,i)=>
      term.sku===prior.refs[i] && current.some(c=>c.sku===term.sku && isDeepStrictEqual(reference(c),term)));
    const selected=allChoices(prior).find(t=>t.sku===sku);
    if (unchanged && selected) product=current.find(c=>c.sku===sku && isDeepStrictEqual(reference(c),selected));
    if (other) {
      const second=shown.find(t=>t.sku===other);
      comparison=current.find(c=>c.sku===other && isDeepStrictEqual(reference(c),second));
      if (!comparison || other===sku) product=undefined;
    }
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
      context={search:prior.search,preferences:prior.preferences,refs:[]};
    }
  }
  await db.transaction(async tx=>{
    const access=await verify(tx,auth,row.id,replay?"done":"pending");
    if (context.resultsUntil && context.resultsUntil<=access.now) throw stale();
    if (!replay) await tx.update(turns).set({state:"done",context:contextSchema.parse(context),
      result:{focusOutcome:outcome,field,other}}).where(eq(turns.id,row.id));
  }).finally(timer("persist"));
  const selected=allChoices(prior).find(t=>t.sku===product?.sku);
  const index=selected?shown.findIndex(t=>t.product===selected.product):-1;
  const position=index<0?undefined:index+1;
  const text=product && comparison?describePair(product,index+1,comparison,prior.refs.indexOf(comparison.sku)+1,field,prior.preferences):
    product?
    describeChoice(product,index+1,selected?.option,field,family):
    outcome==="stale"?"Those results have changed. Search again to see current options.":
      "Which item did you mean? Choose a result number or name from the latest list.";
  return {kind:product?"matches":"clarify",turnId:row.id,expiresAt:row.expiresAt.toISOString(),simulated:!paid,
    resultPosition:position,products:product?[card(product)]:[],text,summary:summarize(context)};
}

function reference(item:Verified) {
  const {sku,variantId,stock,price,revision,name,id,category,connections}=item;
  return {sku,variantId,stock,price,revision,name,product:id,category,connections,option:factText(item,"color")};
}

async function namedSnapshot(db:Database,context:Context,row:Turn,m:Interpretation):Promise<Context|undefined> {
  const key=m.mention!.toLowerCase();
  const {products,alternatives}=await eligible(db,context.search,undefined,60,context.preferences);
  const matches=[...products,...alternatives].filter(p=>p.name.toLowerCase()===key || p.sku.toLowerCase()===key);
  if (!matches.length || new Set(matches.map(p=>p.id)).size!==1) return;
  const primary=matches[0];
  return {search:context.search,preferences:context.preferences,refs:[primary.sku],terms:[reference(primary)],
    alternatives:matches.slice(1).map(reference),resultsUntil:+row.expiresAt};
}

const explanations:Record<string,string>={
  budget:"What exact INR price range or maximum should I use? I’ve paused the previous results.",
  preference:"Which preference should I keep? Please specify any required limit.",
  category:"Which category should I use: keyboards, mice or headphones?",
  privacy:"Please send a shorter request without personal details, links or credentials. I can only read the catalog and your cart without addition approval. Earlier choices are paused.",
  requirements:"Please clarify your requirements before choosing an item. Earlier results are paused.",
  unsupported:"I can search products, read your cart or help add one item type. Use the manual cart to edit items. Purchasing is unavailable.",
};

// A category attached to a literal SKU may describe the item instead of
// editing the search. Only the catalog can corroborate it. Never grant a write.
async function literalTarget(db:Database,prior:Context,row:Turn,m:Interpretation,text:string,literal:string) {
  const sku=literal.toUpperCase();
  const rest=text.toLowerCase().replace(sku.toLowerCase()," ");
  if (m.mention && m.mention.toUpperCase()!==sku || m.position || m.other || m.amount || m.relation ||
      !/\b(add|put|include|place|tuck|pop|toss|review)\b/.test(rest) ||
      /\b(and|or|also|plus|instead|except|without|under|over|below|above|only if|compare|remove|cancel)\b/.test(rest) ||
      /[₹+]/.test(rest)) return;
  const {products}=await eligible(db,prior.search,sku);
  const item=products[0];
  if (!item || item.sku!==sku) return;
  const group=Object.hasOwn(categories,item.category)?categories[item.category as keyof typeof categories]:undefined;
  const ref=reference(item);
  const old=allChoices(prior).find(t=>t.sku===sku);
  if (!group || old && !isDeepStrictEqual(old,ref)) return;
  const words=rest.split(/[^a-z0-9]+/);
  if (words.some(w=>Object.hasOwn(categories,w) && categories[w as keyof typeof categories]!==group ||
    ["white","black","blue","red"].includes(w) && w!==ref.option) ||
    m.attribute && m.attribute!==ref.option || m.changes.length>1 ||
    m.changes.some(e=>e.key!=="category" || e.value!==group || e.op!=="eq" || e.strength!=="required")) return;
  const count=proposedCount(text,{...m,mention:literal},
    {...prior,draft:undefined});
  if (!count) return;
  // A literal lookup supplied no numbered result. Retain an unranked
  // snapshot for the draft and quote, never authority over "the first".
  const context:Context=old?prior:{search:{...prior.search,category:group},preferences:prior.preferences,refs:[],terms:[],alternatives:[ref],resultsUntil:+row.expiresAt};
  return {context,count,sku};
}

export async function guideTurn(db:Database,auth:Auth,key:string,request:TurnBody,
  provider:Adapter=fakeProvider(),network="local",monitor:Monitor & {observe?:(e?:DiagnosticEvidence)=>void}={}):Promise<GuideResult> {
  return timedTurn(monitor,deadline=>processTurn(db,auth,key,request,provider,network,deadline,monitor.observe));
}

// A2: mixed answers have an independent, read-only catalog projection.
// Never promote a comparison or a tip to a selection or action.
async function displayedLesson(db:Database,c:Context,text:string,concept?:Concept,drawbacks?:string):Promise<Lesson> {
  const prefix=concept && c.study?.topic!==concept?lessons[concept]+" ":"";
  const unavailable={text:prefix+"Please show a fresh list so I can verify those options.",clarify:true};
  if (c.unresolved || !c.resultsUntil || c.resultsUntil<=Date.now() || !c.terms?.length ||
      c.terms.length!==c.refs.length) return unavailable;
  const {products,alternatives}=await eligible(db,c.search,undefined,60,c.preferences);
  const options=[...products,...alternatives];
  const shown:Verified[]=[];
  const group=/\b(mouse|mice|headphones|keyboards?)\b/i.exec(text)?.[1].toLowerCase();
  for (const [i,t] of c.terms.entries()) {
    const v=options.find(p=>p.sku===c.refs[i]);
    if (!v || !isDeepStrictEqual(reference(v),t) || group && categories[group as keyof typeof categories]!==c.search.category)
      return unavailable;
    shown.push(v);
  }
  if (drawbacks) {
    const sku=inspectReference(drawbacks,c);
    const item=shown.find(p=>p.sku===sku);
    if (!item || c.family) return {text:"Which displayed option should I check for trade-offs?",clarify:true};
    const caution=factText(item,"backlight")==="no"?"No backlighting is listed. Consider that if you type in dim light.":
      factText(item,"anc")==="no"?"No active noise cancellation is listed. Consider that if you often travel.":
      item.connections?.length===1?"Only "+item.connections[0]+" is listed. Check that connection against your device.":
      "I can’t establish a drawback from these facts alone. Which feature matters most to you?";
    return {text:item.name+" ("+item.sku+") · "+caution};
  }
  if (!concept) {
    const advice=explain(shown,c.search,c.preferences);
    return advice?{text:[advice.reason,advice.tradeoff].filter(Boolean).join(" ")}:unavailable;
  }
  const facts=shown.map(p=>p.name+" ("+p.sku+") · "+(factText(p,concept)??"unknown"));
  return {text:prefix+"Verified listings: "+facts.join("; ")+".",study:{topic:concept,depth:"practical"}};
}

async function processTurn(db:Database,auth:Auth,key:string,request:TurnBody,provider:Adapter,network:string,
  deadline:AbortSignal,observe?:(e?:DiagnosticEvidence)=>void):Promise<GuideResult> {
  const body=turnBody.parse(request);
  requireTime("commit");
  const paid=typeof provider!=="function";
  if (auth.browser && (!paid || provider.permit!==auth.browser.permit)) throw closed();
  const evaluation=paid && !auth.browser;
  const admission=await start(db,auth,z.uuid().parse(key),body,network,evaluation).finally(timer("admission"));
  if (admission.recovered) return {...admission.recovered,simulated:!paid};
  const {row,replay,context}=admission;
  try {
    if (replay) {
      const focus=z.object({focusOutcome,field:topic.optional(),other:z.string().optional()}).safeParse(row.result);
      if (focus.success) return focusReply(db,auth,row,context,context.focus??null,paid,focus.data.field,focus.data.focusOutcome,context.family,"",focus.data.other);
      const stored=z.object({dialogue}).safeParse(row.result);
      if (stored.success) return conversationalReply(row,context,stored.data.dialogue,paid);
    }
    const plan=!evaluation && lessonPlan(body.message,context);
    if (plan && (!replay || z.object({lesson:z.literal(true)}).safeParse(row.result).success)) {
      const base=context??{search:emptySearch,refs:[]};
      let lesson:Lesson;
      if ("generate" in plan) {
        lesson={text:offlineText,clarify:true};
        if (replay) lesson={text:"I don’t save generated explanations. Please ask again if needed.",clarify:true,study:base.study};
        else if (paid && provider.educationRehearsal) {
          const names=(await catalog(db).list()).map(p=>p.name);
          if (mentionsCatalog(body.message,names)) {
            lesson={text:"Which listed product and specification should I check?",clarify:true};
          } else {
            try {
              for (let i=1;i<=Math.min(limits.calls,limits.retries+1);i++) {
                const reply=await dispatch(db,auth,row.id,provider,{intent:null,education:{question:body.message}},i,deadline);
                if (reply.retryable) continue;
                lesson=checkedLesson(reply.output,body.message,names);
                break;
              }
            } catch (error) {
              // Settlement and cancellation stay inside dispatch. Never retry a dispatched answer.
              if (!(error instanceof GuideError) || !["INVALID","UNAVAILABLE","SIZE","RATE","TIMEOUT"].includes(error.code)) throw error;
              requireTime("commit");
            }
          }
        }
      } else if ("text" in plan) lesson=plan;
      else lesson=await displayedLesson(db,base,body.message,"compare" in plan?plan.compare:undefined,
        "drawbacks" in plan?plan.drawbacks:undefined);
      const state=contextSchema.parse({...base,draft:undefined,study:lesson.study});
      await db.transaction(async tx=>{
        const access=await verify(tx,auth,row.id,replay?"done":"pending");
        if (state.resultsUntil && state.resultsUntil<=access.now) throw stale();
        if (!replay) await tx.update(turns).set({state:"done",context:state,result:{lesson:true}}).where(eq(turns.id,row.id));
      }).finally(timer("persist"));
      return {kind:lesson.clarify?"clarify":"matches",products:[],text:lesson.text,simulated:!paid,turnId:row.id,
        expiresAt:row.expiresAt.toISOString(),summary:summarize(state)};
    }
    const action=recognize(body.message,context?.refs??[],context?.terms);
    if (evaluation && action) throw closed(); // Q6 is read-only even for a direct shopper command.
    if (action && !replay && !context?.unresolved) {
      const previous=forgetChoice(context??{search:emptySearch,refs:[]});
      const family=context && !action.direct && action.byReference && familyOf(body.message,context);
      if (family) return await conversation(db,auth,row,body,context!,admission.revision,provider,deadline,undefined,
        {target:null,quantity:action.args.quantity,family});
      if (action.direct) return {...await issue(db,auth,row,body,previous,admission.revision).finally(timer("persist")),simulated:!paid};
      const proposal=await run(db,auth,row.id,provider,previous.search,{name:"propose_add",args:action.args},deadline);
      if (!proposal.terms) throw invalid();
      return {...await issue(db,auth,row,body,previous,admission.revision,proposal.terms).finally(timer("persist")),simulated:!paid};
    }
    const interpretedAt=timer("interpret");
    let next=interpret(body.message,context);
    if (next.call) record("screen",{status:204}); // Only typed arguments leave this path.
    interpretedAt();
    let interpreted=false;
    let suspended=context?.unresolved??false;
    let reason:string|undefined;
    let preferences=context?.preferences;
    let anchor:Recommendation|undefined;
    let pendingIssue=context?.issue;
    let prior:Context=context??{search:emptySearch,refs:[]};
    const text=body.message;
    const route=!evaluation && !replay && next.call?.name!=="read_cart";
    const focus=(sku:string|null,field?:Topic,family?:string,other?:string)=>
      focusReply(db,auth,row,prior,sku,paid,field,undefined,family,text,other);
    const cancel=()=>{
      if (replay) throw stale();
      return conversation(db,auth,row,body,prior,admission.revision,provider,deadline);
    };
    let adjusted=false;
    if (route) {
      // Do not let a partial local filter resolve a previously uncertain change.
      if (prior.unresolved) next={search:prior.search,call:null};
      if (body.inspectedSku && (prior.refs.includes(body.inspectedSku) || prior.focus===body.inspectedSku)) {
        const last=prior.focus??prior.inspected;
        prior={...forgetChoice(prior),inspected:body.inspectedSku,
          previous:last!==body.inspectedSku?last:prior.previous};
      }
      if (cancels(text) || /^(?:no thanks|i(?:'ll| will) (?:pass|keep (?:my|the) (?:current |old )?(?:keyboard|mouse|headphones)))[.!]?$/i.test(text))
        return await cancel();
      const edit=variantChoice(text,prior)===undefined?adjustment(text,prior):undefined;
      const cheaper=/^(?:(?:wait|please)[, ]+)?(?:(?:show|find|suggest|recommend)(?: me)? (?:something cheaper|a cheaper (?:one|alternative|option))|can i save money without losing what i need)(?: than (.+?))?[?!.]?$/i.exec(text);
      if (cheaper && !prior.unresolved) {
        adjusted=true;
        const target=cheaper[1]?inspectReference(cheaper[1],prior):
          prior.draft?.target??prior.focus??prior.inspected??(prior.refs.length===1?prior.refs[0]:undefined);
        anchor=allChoices(prior).find(t=>t.sku===target);
        if (!anchor || prior.family || prior.draft?.family || prior.draft && prior.draft.until<=Date.now())
          return await focus(null);
        const search={...prior.search,max:anchor.price,maxInclusive:false};
        next={search,call:{name:"search_products",args:search}};
        interpreted=true;
      } else if (edit) {
        adjusted=true;
        interpreted=true;
        if ("issue" in edit) {
          reason=pendingIssue=edit.issue;
          suspended=true;
          next={search:prior.search,call:null};
        } else {
          preferences=edit.preferences;
          suspended=false;
          const search=edit.search;
          if (!search.category) reason="category";
          // Preserve the original typed search tool path for phrases it already handles.
          if (search.category && (next.call?.name==="search_products" || interpret(text).call?.name==="search_products"))
            interpreted=false;
          next={search,call:search.category?{name:"search_products",args:search}:null};
        }
      }
    }
    if (route && !adjusted) {
      const draft=(target:string|null,quantity:number|null,family?:string)=>
        conversation(db,auth,row,body,prior,admission.revision,provider,deadline,undefined,{target,quantity,family});
      if (!prior.unresolved && /^(?:is the (?:more )?expensive one worth it|what do i get for the extra money|why is (?:this|that) (?:mouse|keyboard|one|product) more expensive)[?!.]?$/i.test(text)) {
        if (prior.refs.length!==2 || prior.family) return await focus(null);
        const [first,second]=prior.terms??[];
        if (!first || !second || first.price===second.price) return await focus(null);
        const [high,low]=paise(first.price)>paise(second.price)?[first,second]:[second,first];
        if (text.toLowerCase().startsWith("why") && (prior.focus??prior.inspected)!==high.sku) return await focus(null);
        return await focus(high.sku,"price",undefined,low.sku);
      }
      const about=/^what(?: is|'s) (?:the )?(dpi|weight|battery life|connectivity|layout|switch type) (?:of|on) (.+?)[?!.]?$/i.exec(text);
      if (about) {
        const target=about[2].replace(/ (?:displayed )?(keyboard|mouse|headphones)$/i," one");
        const found=inspectReference(target,prior);
        const category=/ (keyboard|mouse|headphones)$/i.exec(about[2])?.[1].toLowerCase();
        return await focus(found && (!category || category===prior.search.category)?found:null,questionField(text));
      }
      const selection=readOnlySelection(text,prior);
      if (selection!==undefined) return await focus(selection);
      const variant=variantChoice(text,prior);
      if (variant!==undefined)
        return await (variant && prior.draft?draft(variant,prior.draft.quantity):focus(variant));

      const field=questionField(text);
      const sku=inspectReference(text,prior);
      if (sku) {
        const family=familyOf(text,prior);
        const specific=family && selectedVariant(prior,family);
        if (prior.draft && !isReadOnlyReference(text)) return await draft(specific||(family?null:sku),prior.draft.quantity,specific?undefined:family);
        return await focus(specific||sku,field,specific?undefined:family??
          (sku===prior.focus && field?prior.family:undefined));
      }
      // Invalid ranks and demonstratives are not new searches.
      if (sku===null && (next.call || pointsAtChoice(text) || /^(?:the )?(?:(?:number |#)\w+|(?:first|second|third|fourth|fifth|last|blue|black|red|white|wireless|wired)(?: one)?)[.!?]?$/i.test(text)))
        return await focus(null);
      if (next.call?.name==="get_variant") return await focus(next.call.args.sku);
      const quantity=selectedQuantity(text);
      if (prior.focus && quantity && !prior.draft)
        return await draft(prior.family?null:prior.focus,quantity,prior.family);
      if (!next.call && prior.search.category) {
        const fresh=interpret(text);
        if (fresh.search.category && fresh.search.category!==prior.search.category) next=fresh;
      }
      if (field && /\b(it|this|that|its)\b/i.test(text)) next={search:prior.search,call:null};
      // Retain the bounded extractor only for an explicit add or slot response.
      // Words such as cart, want or like are insufficient evidence on their own.
      const frame=shoppingFrame(text,prior);
      const correction=prior.draft && /\b(actually|instead|make|change|switch|meant)\b/i.test(text);
      if (frame && (!next.call || correction) && !isReadOnlyReference(text.replace(/\?$/,"")) &&
          (/\b(add|put|include|place|review|toss|pop)\b/i.test(text) ||
            prior.draft && !/\b(cart|basket)\b/i.test(text)))
        return await conversation(db,auth,row,body,prior,admission.revision,provider,deadline,frame);

      if (!next.call) {
        interpreted=true;
        const screened=timer("screen");
        const input=packet(text,prior);
        screened({status:input?200:422});
        let m:Interpretation|undefined;
        if (input) {
          let reply;
          for (let i=1;i<=Math.min(limits.calls,1+limits.retries);i++) {
            reply=await dispatch(db,auth,row.id,provider,{intent:null,semantic:input},i,deadline);
            if (!reply.retryable) break;
          }
          if (!reply || reply.retryable) throw unavailable();
          const parsed=intent.safeParse(reply.output);
          record("interpret",{status:parsed.success?200:422});
          if (!parsed.success) throw invalid();
          m=parsed.data;
          const blocked=m.unresolved || m.intent==="ambiguous" || prior.unresolved && m.intent!=="read_cart";
          observe?.(diagnostic(m,prior.search,undefined,blocked?resolveReference(prior,m,text).trace:undefined));
        }
        const codes=text.match(/\b(?:kb|ms|hp)-[a-z0-9-]+\b/gi)??[];
        if (!m || m.unresolved || m.intent==="ambiguous") {
          suspended=true;
          reason=!m?"privacy":"requirements";
        } else if (m.intent==="add" && codes.length) {
          const target=!prior.unresolved && !admission.expired && codes.length===1?
            await literalTarget(db,prior,row,m,text,codes[0]):undefined;
          if (target) {
            prior=target.context;
            const {sku}=target;
            const {trace,sku:resolved}=resolveReference(prior,{...m,changes:[],mention:sku,attribute:null},text);
            if (resolved!==sku) {
              observe?.(diagnostic(m,prior.search,undefined,trace));
              return await focus(null);
            }
            trace.normalized=!!(m.changes.length || m.attribute || !m.mention);
            observe?.(diagnostic(m,prior.search,{search:prior.search,corrected:m.changes.map(e=>e.key),rejected:[]},trace));
            return await draft(sku,target.count.quantity);
          }
          suspended=true;
          reason="requirements";
          observe?.(diagnostic(m,prior.search,{corrected:[],rejected:m.changes.map(e=>e.key)}));
        } else if (m.changes.length || ["discover","refine","correct_requirements"].includes(m.intent)) {
          const resolves=!prior.unresolved || m.intent==="correct_requirements" ||
            (m.intent==="discover" && m.changes.some(change=>change.key==="category"));
          const review=resolves && ["discover","refine","correct_requirements","negate"].includes(m.intent)?
            reviewSearch(prior,m,text):{corrected:[],rejected:m.changes.map(e=>e.key),search:undefined};
          observe?.(diagnostic(m,prior.search,review));
          const search=review.search;
          if (!search) {suspended=true;reason="requirements";}
          else next={search,call:{name:"search_products",args:search}};
        } else if (m.intent==="read_cart") {
          next={search:prior.search,call:{name:"read_cart",args:{}}};
        } else if (m.intent==="cancel" || m.intent==="negate") return await cancel();
        else if (m.intent==="unsupported") {reason="unsupported";suspended=true;}
        else if (prior.unresolved) reason="requirements";
        else {
          const requestMeaning=comparisonRequest(m,text);
          let resolution=resolveReference(prior,requestMeaning,text);
          if (requestMeaning.intent!==m.intent || requestMeaning.field!==m.field)
            resolution.trace.normalized=true;
          // Explicit, literal names/codes can identify a catalog item outside the
          // top five. Retrieve it under the same requirements before assigning rank.
          if (resolution.trace.outcome==="lookup" && !admission.expired && m.mention) {
            const resolved=await namedSnapshot(db,prior,row,m);
            if (resolved) {
              prior=resolved;
              resolution=resolveReference(prior,m,text);
            }
          }
          const {sku:chosen,other}=resolution;
          const trace=resolution.trace;
          if (admission.expired) {
            trace.outcome="stale";trace.reason="snapshot";
          } else if (trace.outcome==="lookup") trace.outcome="clarify";
          observe?.(diagnostic(m,prior.search,undefined,trace));
          const family=resolution.family;
          const specific=family && selectedVariant(prior,family);
          if (["add","variant","quantity","correct"].includes(m.intent)) {
            if (admission.expired) return await focus(null);
            if (isReadOnlyReference(text) && !/\b(add|put|include|place|tuck|pop|toss)\b/i.test(text)) {
              observe?.(diagnostic(m,prior.search,undefined,{...trace,outcome:"clarify",reason:"unsupported"}));
              return await focus(null);
            }
            const count=proposedCount(text,m,prior);
            if (!count) {
              observe?.(diagnostic(m,prior.search,undefined,{...trace,outcome:"clarify",reason:"quantity"}));
              return await focus(null);
            }
            if (!chosen && (trace.reason!=="missing" || m.mention || m.position || m.relation || m.attribute))
              return await focus(null);
            const unresolvedFamily=family??(!m.position && !m.attribute && !m.mention?prior.family:undefined);
            if (unresolvedFamily && !specific) return await draft(null,count.quantity,unresolvedFamily);
            return await draft(specific||chosen||null,count.quantity);
          }
          if (!chosen) return await focus(null);
          const topic=["question","compare","inspect"].includes(m.intent)?requestMeaning.field??undefined:undefined;
          const response=await focus(specific||chosen,topic,specific?undefined:family??
            (topic && chosen===prior.focus?prior.family:undefined),other);
          if (response.kind==="clarify")
            observe?.(diagnostic(m,prior.search,undefined,{...trace,outcome:"stale",reason:"snapshot"}));
          return response;
        }
      }
    }
    if (route) {
      if (!anchor && next.call?.name==="search_products" && !coherent(next.search)) {
        reason=pendingIssue="budget";
        suspended=interpreted=true;
        next={search:prior.search,call:null};
      }
      if (prior.search.category && next.search.category!==prior.search.category)
        preferences=globalPreferences(preferences);
    }
    const {search,call}=replay
      ? {search:context.search,call:z.object({call:toolCall.nullable()}).parse(row.result).call}
      : next;
    if (replay) {
      const saved=z.object({reason:z.string().optional(),anchor:recommendation.optional()}).parse(row.result);
      reason=saved.reason;
      anchor=saved.anchor;
    }
    const planned=replay ? z.object({decision:decisionSchema}).parse(row.result).decision : interpreted?undefined:
      (await run(db,auth,row.id,provider,search,call,deadline,preferences)).decision;
    // Resolve facts again after the provider wait, including on response-loss recovery.
    await db.transaction(tx=>verify(tx,auth,row.id,replay?"done":"pending"));
    let compared:Verified|undefined;
    if (anchor) {
      // The new strict ceiling intentionally excludes the anchor. Verify its
      // identity and original terms separately, including on response replay.
      compared=(await eligible(db,{...search,maxInclusive:true},anchor.sku)).products[0];
      if (!compared || !isDeepStrictEqual(reference(compared),anchor)) {
        if (replay || !context) throw stale();
        return await focusReply(db,auth,row,context,anchor.sku,paid);
      }
    }
    const current=call?await execute(db,auth.guest,search,call,call,preferences).finally(timer("catalog")):{...question,text:clarification(body.message,context?.refs??[])};
    const decision=decisionSchema.parse(planned??current.decision);
    if (!isDeepStrictEqual(current.decision,decision)) throw stale();
    const listing=call?.name==="search_products" || call?.name==="get_variant";
    const snapshot=contextSchema.parse(suspended && !listing?{search,preferences,issue:pendingIssue,refs:[],unresolved:true}:
      listing?{search,preferences,refs:decision.skus,terms:current.products.map(reference),
        alternatives:current.alternatives?.map(reference),resultsUntil:+row.expiresAt}:
        {refs:[],...(reason==="category"?{}:context),search,preferences,draft:undefined});
    await db.transaction(async tx=>{
      const access=await verify(tx,auth,row.id,replay?"done":"pending");
      if (anchor && !replay && context?.resultsUntil && context.resultsUntil<=access.now) throw stale();
      if (!replay) {
        requireTime("commit");
        await tx.update(turns).set({state:"done",result:{decision,call,reason,anchor},context:snapshot}).where(eq(turns.id,row.id));
      }
    }).finally(timer("persist"));
    const first=current.products[0];
    const saving=compared && first?"You save "+formatPrice(paise(compared.price)-paise(first.price))+" on "+first.name+" versus "+compared.name+". ":"";
    return {turnId:row.id,kind:decision.kind,products:current.products.map(card),text:reason?explanations[reason]:saving+current.text,simulated:!paid,
      advice:listing?explain(current.products,search,preferences,compared):undefined,
      expiresAt:row.expiresAt.toISOString(),summary:summarize(snapshot)};
  } catch (error) {
    if (!replay) await db.update(turns).set({state:"failed"}).where(and(eq(turns.id,row.id),eq(turns.state,"pending"))).finally(timer("persist"));
    throw error;
  }
}
