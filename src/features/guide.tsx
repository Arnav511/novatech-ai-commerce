"use client";

import {useEffect,useRef,useState} from "react";
import {ArrowUp,RotateCcw,Sparkles,X} from "lucide-react";
import {useCart} from "@/features/cart/cart";
import {formatPrice} from "@/domain/discovery";
import {bootstrap} from "@/features/cart/client";
import {ProductCard} from "@/features/catalog/product-card";
import type {GuideResult} from "@/domain/assistant";

const money=(value:string)=>formatPrice(BigInt(value.replace(".","")));
type Attempt={message:string;path:string;key:string;body:object};
type Access={enabled:boolean;expiresAt?:string;priorTurnId?:string|null;contextUntil?:string};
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

export function Guide({close}:{close:()=>void}) {
  const {syncGuide,cart,busy,unresolved}=useCart();
  const [retry,setRetry]=useState<Attempt>();
  const dialog=useRef<HTMLDialogElement>(null);
  const feed=useRef<HTMLDivElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const csrf=useRef("");
  const [access,setAccess]=useState<Access>();
  const [history,setHistory]=useState<Exchange[]>([]);
  const [pending,setPending]=useState("Checking access…");
  const [error,setError]=useState("");
  const live=!!access?.expiresAt;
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
      if (current) setAccess(status);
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
    if (action==="submit" && (!message || retry || reviewing)) return;
    setError("");
    setPending(action==="submit" && live?"Checking the catalog…":action==="confirm"?"Confirming addition…":"Updating Guide…");
    let attempt:Attempt|undefined;
    try {
      if (action==="reset" || action==="end") {
        await request(action==="end"?"session":"context","DELETE",csrf.current,{});
        setHistory([]);
        setRetry(undefined);
        setAccess(action==="end"?{enabled:true}:{enabled:true,expiresAt:access?.expiresAt});
      } else if (!live) {
        const session=await bootstrap();
        csrf.current=session.csrf;
        syncGuide(session);
        setAccess(await request<Access>("session","POST",csrf.current,{code:message}));
      } else {
        if (action==="retry") attempt=retry;
        else if (action==="submit") {
          attempt={path:"turns",key:crypto.randomUUID(),message,
            body:{message,priorTurnId:access?.priorTurnId??null,cartRevision:cart?.revision}};
        } else if (proposal) {
          attempt={path:"actions/"+proposal.id,key:crypto.randomUUID(),message:history.at(-1)!.message,
            body:{decision:action,proof:proposal.proof,expected:proposal.expected,turnId:access?.priorTurnId}};
        }
        if (!attempt) return;
        const next=action==="submit"?[...history.slice(-5),{message}]:history;
        setHistory(next);
        const answer=await request<GuideResult>(attempt.path,"POST",csrf.current,attempt.body,attempt.key);
        if (!answer) throw new Error();
        if (answer.mutation) syncGuide({csrf:csrf.current,cart:answer.mutation.cart});
        setHistory([...next.slice(0,-1),{message:attempt.message,answer}]);
        setAccess({...access!,priorTurnId:answer.turnId,contextUntil:answer.expiresAt});
        setRetry(undefined);
      }
      if (input.current) input.current.value="";
    } catch(e) {
      if (attempt && (!(e instanceof Failure) || e.status>=500)) {
        setRetry(attempt);
        setError(e instanceof Failure?e.message:"Connection interrupted. Check the original request before repeating it.");
        return;
      }
      setRetry(undefined);
      if (e instanceof Failure && e.status===401) {
        setAccess({enabled:true});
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
      <span>Local simulation</span>
      {live && <><button disabled={!!pending} onClick={()=>act("reset")}><RotateCcw size={15}/>Reset</button>
        <button disabled={!!pending} onClick={()=>act("end")}>End session</button></>}
    </div>}
    <div className="guide-feed" ref={feed}>
      {access && !live && <div><h3>Invitation required</h3>
        <p>{access.enabled?"Enter your one-time code for up to eight hours of access.":"Guide is currently disabled."} Explore and your cart are always available.</p></div>}
      {live && !history.length && <div><h3>{access?.priorTurnId?"Continue your search":"What are you looking for?"}</h3>
        <p>{access?.priorTurnId?"Your previous filters are still active. Reset to start fresh.":"Try “keyboards under ₹4,000”, then “wireless only”. You can also ask to see your cart."}</p></div>}
      {history.map(({message,answer},index)=><div key={answer?.turnId??index}>
        <p className="guide-mine">{message}</p>
        {answer && <><p>{answer.text}</p>
          {answer.products.map(product=><ProductCard key={product.sku} product={product} onInspect={()=>dialog.current?.close()}/>)}</>}
      </div>)}
    </div>
    {proposal && (reviewing ? <section className="guide-review" aria-label="Review addition">
      <h3>{proposal.name} <span>{proposal.option}</span></h3>
      <div>{proposal.sku} · {proposal.stock} in stock</div>
      <div>Add {proposal.quantity} × {money(proposal.unitPrice)}</div>
      <strong>Line total ({proposal.resultingQuantity}) <span>{money(proposal.lineTotal)}</span></strong>
      <small>Expires at {new Date(proposal.expiresAt).toLocaleTimeString("en-IN")}</small>
      <div className="guide-choices">
        <button disabled={blocked || !!retry} onClick={()=>act("cancel")}>Cancel</button>
        <button disabled={blocked || !!retry} onClick={()=>act("confirm")}>Confirm addition</button>
      </div>
    </section> : <p role="status">Proposal expired. Request a fresh review.</p>)}
    {retry && <button className="guide-retry" disabled={blocked} onClick={()=>act("retry")}>Check original request</button>}
    <div role="status" className="guide-status">{pending || error || history.at(-1)?.answer?.text && <span className="sr-only">{history.at(-1)?.answer?.text}</span>}</div>
    {access?.enabled && <>
      <p className="guide-note">Simulated locally. No external AI processing. Avoid personal information. Filters expire after 30 minutes.</p>
      {!reviewing && !retry && <form onSubmit={e=>{e.preventDefault();void act("submit");}}>
        <input key={String(live)} ref={input} aria-label={live?"Message Guide":"Invitation code"}
          type={live?"text":"password"} autoComplete="off" required maxLength={live?1000:43}
          placeholder={live?"Describe what you need…":"One-time invitation code"} readOnly={!!pending}/>
        <button disabled={blocked} aria-label={live?"Send message":"Redeem invitation"}><ArrowUp/></button>
      </form>}
    </>}
  </dialog>;
}
