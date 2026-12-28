"use client";

import {useEffect,useRef,useState} from "react";
import {ArrowUp,RotateCcw,Sparkles,X} from "lucide-react";
import {useCart} from "@/features/cart/cart";
import {formatPrice} from "@/domain/discovery";
import {bootstrap} from "@/features/cart/client";
import {ProductCard} from "@/features/catalog/product-card";
import type {GuideAccessState,GuideResult} from "@/domain/assistant";
import type {CartView} from "@/domain/cart";

const money=(value:string)=>formatPrice(BigInt(value.replace(".","")));
type Attempt={message:string;path:string;key:string;body:object};
type Receipt={operationKey:string;text:string;cart:CartView};
type Access={enabled:boolean;state?:GuideAccessState;mode?:"simulation"|"live"|"mock";expiresAt?:string;priorTurnId?:string|null;contextUntil?:string;summary?:GuideResult["summary"]};
type Exchange={message:string;answer?:GuideResult};
class Failure extends Error {
  constructor(message:string,public status:number) {super(message);}
}
async function request<T>(path:string,method="GET",csrf="",body?:object,key:string=crypto.randomUUID()):Promise<T|undefined> {
  const response=await fetch("/api/assistant/"+path,{method,signal:AbortSignal.timeout(14000),cache:"no-store",
    headers:{"Content-Type":"application/json","X-Cart-CSRF":csrf,"Idempotency-Key":key},
    body:body && JSON.stringify(body)});
  if (!response.ok) throw new Failure((await response.json()).message,response.status);
  return response.status===204?undefined:response.json();
}
function feedback(error:unknown) {
  return error instanceof Failure?error.message:"Guide connection interrupted or timed out. Reopen the panel or use Explore.";
}

// Q2. Keep only the client-generated operation UUID for this tab. Storage
// can be disabled. In that case the open panel still has its original request.
const storageKey="nova.guide.pending";
function readPending() {
  try {return sessionStorage.getItem(storageKey)??undefined;}
  catch {return undefined;}
}
function remember(key:string) {
  try {sessionStorage.setItem(storageKey,key);}
  catch { /* Storage is optional. */ }
}
function forget(key?:string) {
  try {if (key && readPending()===key) sessionStorage.removeItem(storageKey);}
  catch { /* Storage is optional. */ }
}

type Inspection={turn:string;sku:string}|null;
function RecommendationNote({advice}:{advice:NonNullable<GuideResult["advice"]>}) {
  return <p><strong>Why this pick</strong> · {advice.reason}{advice.tradeoff && <> {advice.tradeoff}</>}</p>;
}

export function Guide({close,inspection,onInspect}:{close:()=>void;inspection:Inspection;onInspect:(value:Inspection)=>void}) {
  const {syncGuide,cart,busy,unresolved}=useCart();
  const [retry,setRetry]=useState<Attempt>();
  const [recovery,setRecovery]=useState<string>();
  const dialog=useRef<HTMLDialogElement>(null);
  const feed=useRef<HTMLDivElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const csrf=useRef("");
  const [access,setAccess]=useState<Access>();
  const [history,setHistory]=useState<Exchange[]>([]);
  const [pending,setPending]=useState("Checking access…");
  const [error,setError]=useState("");
  const live=!!access?.expiresAt;
  const external=access?.mode==="live" || access?.mode==="mock";
  const [consent,setConsent]=useState(false);
  useEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    let current=true;
    async function check() {
      const status=await request<Access>("session");
      if (status?.expiresAt) {
        const session=await bootstrap();
        csrf.current=session.csrf;
        if (current) syncGuide(session);
      }
      if (!current) return;
      setAccess(status);
      const key=readPending();
      if (key && status?.expiresAt && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) {
        setRecovery(key);
        setError("An earlier request was interrupted. Check for a committed addition before repeating it.");
      } else if (key) {
        if (status?.enabled) forget(key);
        setError("The original request cannot be verified. Inspect your cart before repeating it.");
      }
    }
    check().catch(e=>{if(current)setError(feedback(e));}).finally(()=>{if(current)setPending("");});
    return ()=>{current=false;panel.close();};
  },[syncGuide]);
  useEffect(()=>{
    if (!access?.expiresAt) return;
    const expiry=Math.min(Date.parse(access.contextUntil??access.expiresAt),Date.parse(access.expiresAt));
    const timer=setTimeout(()=>dialog.current?.close(),Math.max(0,expiry-Date.now()));
    return ()=>clearTimeout(timer);
  },[access]);
  useEffect(()=>{
    if (!pending) input.current?.focus({preventScroll:true});
    const list=feed.current;
    const last=list?.lastElementChild;
    if (list && last instanceof HTMLElement) list.scrollTop=last.offsetTop-8;
  },[pending,history]);

  const proposal=history.at(-1)?.answer?.proposal;
  const [expired,setExpired]=useState("");
  useEffect(()=>{
    if (!proposal) return;
    const timer=setTimeout(()=>setExpired(proposal.id),Math.max(0,Date.parse(proposal.expiresAt)-Date.now()));
    return ()=>clearTimeout(timer);
  },[proposal]);
  const reviewing=proposal && expired!==proposal.id;
  const blocked=!!pending || busy || unresolved;

  async function act(action:"submit"|"reset"|"end"|"confirm"|"cancel"|"retry") {
    if (pending) return;
    const message=input.current?.value.trim()??"";
    if (action==="submit" && (!message || retry || recovery)) return;
    setError("");
    setPending(action==="submit" && live?"Checking the catalog…":action==="confirm"?"Confirming addition…":"Updating Guide…");
    let attempt:Attempt|undefined;
    try {
      if (action==="reset" || action==="end") {
        await request(action==="end"?"session":"context","DELETE",csrf.current,{});
        forget(recovery??retry?.key);
        setRecovery(undefined);
        setHistory([]);
        onInspect(null);
        setRetry(undefined);
        setConsent(false);
        setAccess({enabled:true,mode:access?.mode,expiresAt:action==="end"?undefined:access?.expiresAt});
      } else if (action==="retry" && recovery) {
        const receipt=await request<Receipt>("recovery","POST",csrf.current,{operationKey:recovery},recovery);
        if (!receipt || receipt.operationKey!==recovery) throw new Error();
        syncGuide({csrf:csrf.current,cart:receipt.cart});
        if (dialog.current?.open) forget(recovery);
        setRecovery(undefined);
        setError(receipt.text);
      } else if (!live) {
        const session=await bootstrap();
        csrf.current=session.csrf;
        syncGuide(session);
        setAccess(await request<Access>("session","POST",csrf.current,external?{code:message,consent}:{code:message}));
      } else {
        if (action==="retry") attempt=retry;
        else if (action==="submit") {
          attempt={path:"turns",key:crypto.randomUUID(),message,
            body:{message,priorTurnId:access?.priorTurnId??null,cartRevision:cart?.revision,
              inspectedSku:inspection && inspection.turn===access?.priorTurnId?inspection.sku:undefined}};
          onInspect(null);
        } else if (proposal) {
          attempt={path:"actions/"+proposal.id,key:crypto.randomUUID(),message:history.at(-1)!.message,
            body:{decision:action,proof:proposal.proof,expected:proposal.expected,turnId:access?.priorTurnId}};
        }
        if (!attempt) return;
        const next=action==="submit"?[...history.slice(-5),{message}]:history;
        setHistory(next);
        if (action==="submit" || action==="confirm") remember(attempt.key);
        const answer=await request<GuideResult>(attempt.path,"POST",csrf.current,attempt.body,attempt.key);
        if (!answer) throw new Error();
        if (dialog.current?.open) forget(attempt.key);
        if (answer.mutation) syncGuide({csrf:csrf.current,cart:answer.mutation.cart});
        setHistory([...next.slice(0,-1),{message:attempt.message,answer}]);
        setAccess({...access!,priorTurnId:answer.turnId,contextUntil:answer.expiresAt,summary:answer.summary??access?.summary});
        setRetry(undefined);
      }
      if (input.current) input.current.value="";
    } catch(e) {
      // Sending a correction can already have invalidated the previous proof.
      if (proposal && attempt?.path==="turns") setExpired(proposal.id);
      if (attempt?.path==="turns") setAccess(current=>current && {...current,summary:undefined});
      if (attempt && (!(e instanceof Failure) || e.status>=500)) {
        setRetry(attempt);
        const warning=readPending()!==attempt.key?" Keep the panel open to check this request.":"";
        setError((e instanceof Failure?e.message:"Connection interrupted. Check the original request before repeating it.")+warning);
        return;
      }
      forget(attempt?.key);
      setRetry(undefined);
      if (e instanceof Failure && e.status===401) {
        forget(recovery);
        setRecovery(undefined);
        setConsent(false);
        setAccess({enabled:true,mode:access?.mode});
        setHistory([]);
      } else if (proposal && attempt?.path.startsWith("actions/")) {
        setHistory(history.slice(0,-1));
      } else if (attempt && action==="submit") {
        // Rejected messages remain editable. Avoid duplicating them in the feed on resubmission.
        setHistory(history);
      }
      setError(feedback(e));
    } finally {setPending("");}
  }
  return <dialog className="glass guide" ref={dialog} aria-labelledby="guide-heading"
    onClose={e=>{if (!e.currentTarget.open) close();}}>
    <div className="guide-bar">
      <h2 id="guide-heading"><Sparkles size={20}/> Shopping Guide</h2>
      <button aria-label="Close Guide" onClick={()=>dialog.current?.close()}><X/></button>
    </div>
    {access?.enabled && <div className="guide-mode">
      <span>{access.mode==="live"?"Live · OpenAI":access.mode==="mock"?"Mock · offline":"Local simulation"}</span>
      {live && <><button disabled={!!pending} onClick={()=>act("reset")}><RotateCcw size={15}/>Reset</button>
        <button disabled={!!pending} onClick={()=>act("end")}>End session</button></>}
    </div>}
    <div className="guide-feed" ref={feed}>
      {access && !access.enabled && <div aria-live="polite">
        <h3>{access.state==="temporarily-unavailable"?"Guide is temporarily unavailable":"Guide is currently disabled"}</h3>
        <p>Explore and your cart are still available. Close the Guide to continue shopping.</p>
      </div>}
      {access?.enabled && !live && <div><h3>Invitation required</h3>
        <p>{external?"Enter your private one-time code.":"Enter your one-time code for up to eight hours of access."} Explore and your cart are always available.</p></div>}
      {live && !history.length && <div><h3>{access?.priorTurnId?"Continue your search":"What are you looking for?"}</h3>
        <p>{access?.priorTurnId?"Your previous filters are still active. Reset to start fresh.":"Try “keyboards under ₹4,000”, then “wireless only”. You can also ask to see your cart."}</p></div>}
      {live && access?.summary && (access.summary.filters || access.summary.results.length>0) &&
        <details className="guide-context"><summary>Active search</summary>
          {access.summary.filters && <p>{access.summary.filters}</p>}
          {access.summary.results.length>0 && <ol>{access.summary.results.map(({name,option,selected},index)=>
            <li key={index}>{name}{option?" · "+option:""}{selected?" (selected)":""}</li>)}</ol>}
        </details>}
      {history.map(({message,answer},index)=><div key={answer?.turnId??index}>
        <p className="guide-mine">{message}</p>
        {answer && <>{answer.products.length>0 && (!access?.summary || answer.turnId!==access.priorTurnId) &&
            <small>Earlier results · check current requirements before choosing</small>}<p>{answer.text}</p>
          {answer.products.map((product,position)=><div key={product.sku}>
            {answer.advice?.sku===product.sku && <RecommendationNote advice={answer.advice}/>}
            <span className="result-number">Result {answer.resultPosition??position+1}</span>
            <ProductCard product={product} onInspect={()=>{
              onInspect({turn:answer.turnId,sku:product.sku});
              dialog.current?.close();
            }}/>
          </div>)}</>}
      </div>)}
    </div>
    {proposal && (reviewing ? <section className="guide-review" aria-label="Review addition">
      <h3>{proposal.name} <span>{proposal.option}</span></h3>
      <div>{proposal.sku} · {proposal.stock} in stock</div>
      <div>Add {proposal.quantity} × {money(proposal.unitPrice)}</div>
      <strong>Line total ({proposal.resultingQuantity}) <span>{money(proposal.lineTotal)}</span></strong>
      <small>Sending another message replaces this review. Expires at {new Date(proposal.expiresAt).toLocaleTimeString("en-IN")}</small>
      <div className="guide-choices">
        <button disabled={blocked || !!retry} onClick={()=>act("cancel")}>Cancel</button>
        <button disabled={blocked || !!retry} onClick={()=>act("confirm")}>Confirm addition</button>
      </div>
    </section> : <p role="status">This review is no longer active. Request a fresh review.</p>)}
    {(retry || recovery) && <button className="guide-retry" disabled={blocked} onClick={()=>act("retry")}>Check original request</button>}
    <div role="status" className="guide-status">{pending || error || history.at(-1)?.answer?.text && <span className="sr-only">
      {history.at(-1)?.answer?.text} {history.at(-1)?.answer?.advice?.reason} {history.at(-1)?.answer?.advice?.tradeoff}
    </span>}</div>
    {access?.enabled && <>
      {external && !live && <label className="guide-consent">
        <input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
        <span>{access.mode==="mock"?"Offline preview · ":""}I agree to external processing by OpenAI for this session. Your screened current message, active filters, product names, codes, prices, selections and pending quantity may be sent for counting and generation. Do not enter personal, payment or login details. Screening can miss them. Abuse monitoring logs may be retained for up to 30 days or longer for safety or legal reasons. Reset clears my shopping context.</span>
      </label>}
      <p className="guide-note">{access.mode==="live"?"Live sessions last up to one hour.":"Simulated locally. No external AI processing."} Avoid personal information. Filters expire after 30 minutes.</p>
      {!retry && !recovery && <form onSubmit={e=>{e.preventDefault();void act("submit");}}>
        <input key={String(live)} ref={input} aria-label={live?"Message Guide":"Invitation code"}
          type={live?"text":"password"} autoComplete="off" required maxLength={live?1000:43}
          placeholder={reviewing?"Change this selection…":live?"Describe what you need…":"One-time invitation code"} readOnly={!!pending}/>
        <button disabled={blocked || (external && !live && !consent)} aria-label={live?"Send message":"Redeem invitation"}><ArrowUp/></button>
      </form>}
    </>}
  </dialog>;
}
