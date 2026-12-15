import "server-only";
import {randomUUID,timingSafeEqual} from "node:crypto";
import {isDeepStrictEqual} from "node:util";
import {and,eq,gt} from "drizzle-orm";
import {z} from "zod";
import {GuideError,stale,timeout,type Context,type GuideResult,type TurnBody} from "@/domain/assistant";
import {allChoices} from "@/domain/shopping-intent";
import {decisionBody,recognize,selection,type ActionBody} from "@/domain/guide-actions";
import {decimal,type Mutation} from "@/domain/cart";
import {formatPrice} from "@/domain/discovery";
import {authorizations,receipts,turns} from "@/server/db/schema";
import type {Database} from "@/server/db/connection";
import {mac,validToken} from "@/server/security/guest";
import {cartService,commitChange,replay,snapshot,type Owner} from "@/services/cart";
import {active,type Auth} from "./access";
import {requireTime} from "./timing";
import {clock,type Tx} from "./meter";
import {quote} from "./tools";

type Turn=typeof turns.$inferSelect;
type Action=typeof authorizations.$inferSelect;
type Terms=Awaited<ReturnType<typeof quote>>;
const forbidden=()=>new GuideError("PROOF",403,"This action cannot be verified. Request a fresh review.");
const changed=()=>new GuideError("TERMS",409,"Price, availability or cart contents changed. Review the item again.");
const elapsed=()=>new GuideError("EXPIRED",410,"This proposal expired. Request a fresh review.");
const amount=(v:string)=>formatPrice(BigInt(v.replace(".","")));

function signature(a:Omit<Action,"state"|"usedAt"|"proofMac">,turn:Turn,owner:Owner) {
  return mac("action",JSON.stringify([owner.guestId,turn.sessionId,turn.requestKey,turn.inputMac.toString("hex"),
    a.id,a.turnId,a.cartId,a.variantId,a.sku,a.quantity,a.stock,String(a.pricePaise),String(a.skuRevision),
    String(a.cartRevision),a.mode,+a.expiresAt]));
}
function matches(a:Action,t:Terms) {
  return a.variantId===t.variantId && a.stock===t.stock && a.pricePaise===t.pricePaise &&
    a.skuRevision===t.skuRevision && a.cartRevision===t.cartRevision;
}
function result(turn:Turn,kind:GuideResult["kind"],text:string):GuideResult {
  return {kind,turnId:turn.id,expiresAt:turn.expiresAt.toISOString(),simulated:true,products:[],text};
}
function added(turn:Turn,mutation:Mutation,terms?:Terms):GuideResult {
  const message=terms?"Added "+terms.quantity+" × "+terms.name+" ("+terms.option+") at "+amount(terms.unitPrice)+" each.":
    "Your earlier addition was committed once.";
  const items=mutation.cart.count+(mutation.cart.count===1?" item":" items");
  return {...result(turn,"added",message+" "+items+" in cart · "+amount(mutation.cart.subtotal)+" subtotal."),mutation};
}
function proposal(turn:Turn,a:Action,t:Terms):GuideResult {
  return {...result(turn,"proposal","Please check the item and quantity before confirming."),proposal:{
    id:a.id,expected:String(a.cartRevision),proof:a.proofMac.toString("base64url"),expiresAt:a.expiresAt.toISOString(),
    sku:t.sku,quantity:t.quantity,stock:t.stock,name:t.name,option:t.option,unitPrice:t.unitPrice,
    resultingQuantity:t.resultingQuantity,lineTotal:t.lineTotal,
  }};
}

function directDigest(turn:Turn) {
  return mac("receipt",JSON.stringify(["direct",turn.sessionId,turn.id,turn.inputMac.toString("hex")]));
}

// A4 Q1–Q2. A tab may retain only a lookup key. Require the original live
// session and a consumed Guide grant. Never dispatch, reissue or renew here.
export async function lookupAddition(db:Database,auth:Auth,key:string) {
  z.uuid().parse(key);
  return cartService(db).owned(auth.guest,async(tx,owner)=>{
    const access=await active(tx,auth);
    const [receipt]=await tx.select({revision:receipts.committedRevision,sku:authorizations.sku,
      quantity:authorizations.quantity}).from(receipts)
      .innerJoin(authorizations,eq(authorizations.id,receipts.authorizationId))
      .innerJoin(turns,eq(turns.id,authorizations.turnId))
      .where(and(eq(receipts.cartId,owner.cartId),eq(receipts.requestKey,key),eq(receipts.kind,"add"),
        eq(authorizations.cartId,owner.cartId),eq(authorizations.state,"used"),eq(turns.sessionId,access.id),
        eq(turns.state,"done"),gt(turns.expiresAt,new Date(access.now))));
    if (!receipt) throw new GuideError("UNKNOWN",404,
      "No addition confirmed. Check again or inspect your cart before using Reset to continue.");
    const cart=await snapshot(tx,owner);
    const text=receipt.quantity+" × "+receipt.sku+" committed once."+
      (receipt.revision!==owner.revision?" Your cart has changed since then.":"");
    return {operationKey:key,committedRevision:String(receipt.revision),text,cart};
  });
}

async function consume(tx:Tx,owner:Owner,turn:Turn,a:Action,key:string,digest:Buffer,t:Terms) {
  if (!matches(a,t) || !timingSafeEqual(signature(a,turn,owner),a.proofMac)) throw changed();
  const mutation=await commitChange(tx,owner,{kind:"add",key,sku:a.sku,quantity:a.quantity,
    expected:String(a.cartRevision),seenPrice:decimal(a.pricePaise),seenVariantRevision:String(a.skuRevision)},digest,a.id);
  await tx.update(turns).set({state:"done",result:{kind:"added",operationKey:key}}).where(eq(turns.id,turn.id));
  return added(turn,mutation,t);
}

export async function recoverTurn(tx:Tx,owner:Owner,turn:Turn) {
  const mutation=await replay(tx,owner,turn.requestKey,directDigest(turn));
  if (mutation) return added(turn,mutation);
  if (turn.state!=="done" || +turn.expiresAt<=await clock(tx)) throw stale();
  const [a]=await tx.select().from(authorizations).where(and(eq(authorizations.turnId,turn.id),
    eq(authorizations.cartId,owner.cartId))).for("update");
  if (!a || a.state!=="pending") throw stale();
  if (+a.expiresAt<=await clock(tx)) throw elapsed();
  const t=await quote(tx,owner,a);
  if (!matches(a,t)) throw changed();
  return proposal(turn,a,t);
}

// Only the original, MAC-bound shopper request can select the direct branch.
// The provider can return evidence for review, never an authorization mode.
export async function issue(db:Database,auth:Auth,row:Turn,body:TurnBody,context:Context,revision:bigint,review?:Terms) {
  return cartService(db).owned(auth.guest,async(tx,owner)=>{
    const access=await active(tx,auth);
    const [turn]=await tx.select().from(turns).where(and(eq(turns.id,row.id),eq(turns.sessionId,access.id))).for("update");
    if (!turn || turn.state!=="pending" || !turn.inputMac.equals(mac("turn",JSON.stringify(body)))) throw stale();
    // A completed conversation draft is eligible only for the review path.
    // No interpretation, including a model's “add”, can create direct authority.
    const draft=context.draft;
    const intent=draft && review
      ? {direct:false,byReference:true,args:selection.parse({sku:draft.target,quantity:draft.quantity})}
      : recognize(body.message,context.refs,context.terms);
    if (draft && (!review || draft.cartRevision!==String(owner.revision) || draft.until<=access.now)) throw changed();
    if (!intent || intent.direct===!!review) throw forbidden();
    if (owner.revision!==revision || (body.cartRevision!==undefined && body.cartRevision!==String(revision))) throw changed();
    const t=await quote(tx,owner,intent.args);
    const seen=allChoices(context).find(term=>term.sku===t.sku);
    if (intent.byReference && !seen) throw stale();
    if (seen && (seen.variantId!==t.variantId || seen.stock!==t.stock || seen.price!==t.unitPrice ||
        seen.revision!==String(t.skuRevision))) throw changed();
    if (review && !isDeepStrictEqual(review,t)) throw changed();
    const now=await clock(tx);
    if (draft && draft.until<=now) throw elapsed();
    requireTime("commit");
    if (now-Number(turn.createdAt)>=14000 || now>=+access.expiresAt || now>=+turn.expiresAt) throw timeout();
    const fields={id:randomUUID(),turnId:turn.id,cartId:owner.cartId,variantId:t.variantId,sku:t.sku,
      quantity:t.quantity,pricePaise:t.pricePaise,stock:t.stock,cartRevision:revision,skuRevision:t.skuRevision,
      mode:intent.direct?"direct":"confirmed",expiresAt:new Date(Math.min(now+300000,+access.expiresAt,+turn.expiresAt,draft?.until??Infinity))};
    const [a]=await tx.insert(authorizations).values({...fields,proofMac:signature(fields,turn,owner),
      state:intent.direct?"granted":"pending"}).returning();
    await tx.update(turns).set({context,state:"done",result:{kind:"proposal"}}).where(eq(turns.id,turn.id));
    if (intent.direct) return consume(tx,owner,turn,a,turn.requestKey,directDigest(turn),t);
    return proposal(turn,a,t);
  });
}

export async function decide(db:Database,auth:Auth,id:string,key:string,request:ActionBody) {
  const body=decisionBody.parse(request);
  z.uuid().parse(id);
  z.uuid().parse(key);
  const outcome=await cartService(db).owned(auth.guest,async(tx,owner)=>{
    const access=await active(tx,auth);
    const digest=mac("receipt",JSON.stringify(["decision",access.id,id,body]));
    const previous=await replay(tx,owner,key,digest);
    const [turn]=await tx.select().from(turns).where(and(eq(turns.id,body.turnId),eq(turns.sessionId,access.id))).for("update");
    if (!turn) throw forbidden();
    if (previous) return added(turn,previous);
    const [a]=await tx.select().from(authorizations).where(and(eq(authorizations.id,id),
      eq(authorizations.turnId,turn.id),eq(authorizations.cartId,owner.cartId))).for("update");
    if (!a || a.mode!=="confirmed" || !validToken(body.proof) || !timingSafeEqual(a.proofMac,signature(a,turn,owner)) ||
      !timingSafeEqual(Buffer.from(body.proof),Buffer.from(a.proofMac.toString("base64url")))) throw forbidden();
    if (turn.state!=="done" || body.expected!==String(a.cartRevision)) throw stale();
    if (a.state==="canceled" && body.decision==="cancel") return result(turn,"canceled","Canceled. Your cart is unchanged.");
    if (a.state==="expired") throw elapsed();
    if (a.state!=="pending") throw stale();
    async function stop(state:"expired"|"canceled") {
      await tx.update(authorizations).set({state}).where(eq(authorizations.id,id));
      await tx.update(turns).set({result:{kind:state}}).where(eq(turns.id,turn.id));
    }
    if (+a.expiresAt<=await clock(tx)) {await stop("expired");return elapsed();}
    if (body.decision==="cancel") {
      await stop("canceled");
      return result(turn,"canceled","Canceled. Your cart is unchanged.");
    }
    try {
      const t=await quote(tx,owner,a);
      if (!matches(a,t)) throw changed();
      await tx.update(authorizations).set({state:"granted"}).where(eq(authorizations.id,id));
      return consume(tx,owner,turn,a,key,digest,t);
    } catch (error) {
      if (!(error instanceof GuideError)) throw error;
      await stop("canceled");
      return error;
    }
  });
  if (outcome instanceof GuideError) throw outcome;
  return {...outcome,simulated:!auth.browser};
}
