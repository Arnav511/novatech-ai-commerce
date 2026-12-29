"use client";

import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {ArrowDown,ArrowUp,Compass,Eye,EyeOff,Maximize2,Minimize2,Minus,RotateCcw,Search,X} from "lucide-react";
import {useStore} from "@/features/store";
import {useCart} from "@/features/cart/cart";
import {Nova,type Pose} from "@/features/nova/character";
import {Answer,Review,matchedAdvice} from "@/features/nova/answer";
import {useConversation,type ConversationProps} from "@/features/nova/conversation";

type Launcher=React.RefObject<HTMLElement|null>;

function useGuidePanel(expanded:boolean,close:()=>void,minimize:()=>void,launcherRef:Launcher) {
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const panel=ref.current!;
    const opener=launcherRef.current??document.activeElement;
    const viewport=window.visualViewport;
    const narrow=matchMedia("(max-width: 760px)");
    function size() {
      panel.style.setProperty("--visible-height",(viewport?.height??innerHeight)+"px");
      panel.style.setProperty("--visible-top",(viewport?.offsetTop??0)+"px");
    }
    function present() {
      const modal=expanded || narrow.matches || !!document.querySelector("dialog:modal:not(.guide)");
      if(panel.open && panel.matches(":modal")===modal) return;
      const focused=panel.contains(document.activeElement)?document.activeElement:null;
      panel.close();
      if(modal) panel.showModal();
      else panel.show();
      if(focused instanceof HTMLElement) focused.focus({preventScroll:true});
      else panel.focus({preventScroll:true});
    }
    size();
    present();
    narrow.addEventListener("change",present);
    viewport?.addEventListener("resize",size);
    viewport?.addEventListener("scroll",size);
    return ()=>{
      narrow.removeEventListener("change",present);
      viewport?.removeEventListener("resize",size);
      viewport?.removeEventListener("scroll",size);
      const inside=panel.contains(document.activeElement) || document.activeElement===document.body;
      panel.close();
      if(!inside) return;
      const target=opener instanceof HTMLElement && opener.isConnected && opener.getClientRects().length?opener:
        document.querySelector<HTMLElement>(".dock .ai, .inline-entry .ai");
      target?.focus({preventScroll:true});
    };
  },[expanded,launcherRef]);
  useEffect(()=>{
    const panel=ref.current!;
    function dismiss(event:KeyboardEvent) {
      if(event.key==="Escape" && !event.isComposing && !panel.matches(":modal")) {
        event.preventDefault();
        close();
      }
    }
    function outside(event:Event) {
      if(panel.open && !panel.matches(":modal") && !panel.contains(event.target as Node)) minimize();
    }
    document.addEventListener("keydown",dismiss);
    document.addEventListener("pointerdown",outside,true);
    document.addEventListener("focusin",outside);
    return ()=>{
      document.removeEventListener("keydown",dismiss);
      document.removeEventListener("pointerdown",outside,true);
      document.removeEventListener("focusin",outside);
    };
  },[close,minimize]);
  return ref;
}

export function Guide(props:ConversationProps & {close:()=>void;launcherRef:Launcher}) {
  const {hidden,hide,show,minimize}=useStore();
  const {open}=useCart();
  const [expanded,expand]=useState(false);
  const dialog=useGuidePanel(expanded,props.close,()=>minimize("guide"),props.launcherRef);
  const {act,history,latest,access,proposal,reviewing,blocked,pending,error,receipt,consent,setConsent,
    live,external,text,compose,interrupted,reconnect,unresolved}=useConversation(props);
  const input=useRef<HTMLInputElement>(null);
  const feed=useRef<HTMLDivElement>(null);
  const [away,setAway]=useState(false);
  const pinned=useRef(false);
  const following=useRef(true);
  function suggest(value:string) {
    if(!input.current || blocked) return;
    compose(value);
    input.current.focus({preventScroll:true});
  }
  function goLatest() {
    const list=feed.current;
    if(list) list.scrollTop=list.scrollHeight;
    following.current=true;
    setAway(false);
  }
  useLayoutEffect(()=>{
    const list=feed.current;
    if(!list || (!following.current && !reviewing && !interrupted && !receipt)) return;
    const turn=list.querySelector<HTMLElement>(".nova-exchange:last-of-type");
    pinned.current=!!(reviewing || pending || receipt || interrupted);
    list.scrollTop=pinned.current?list.scrollHeight:turn?turn.offsetTop-8:0;
  },[pending,history,reviewing,receipt,interrupted]);
  useEffect(()=>{
    const list=feed.current!;
    const resize=new ResizeObserver(()=>{
      // Keep both decisions in reach when the soft keyboard reduces the feed.
      if(pinned.current) list.scrollTop=list.scrollHeight;
      setAway(list.scrollHeight-list.clientHeight-list.scrollTop>65);
    });
    resize.observe(list);
    return ()=>resize.disconnect();
  },[]);
  useEffect(()=>{
    if(!pending && (live || matchMedia("(pointer:fine)").matches)) input.current?.focus({preventScroll:true});
  },[pending,live]);
  const state=access?.state;
  const welcome=!history.length && !interrupted && !receipt && !error;
  const pose:Pose=error || access?.enabled===false?"apology":pending?"thinking":reviewing?"confirm":
    receipt || latest?.kind==="added" && latest.mutation?"success":latest?.products.length?"recommend":
    latest?.kind==="matches"?"pointing":latest?"speaking":access?.priorTurnId?"idle":"welcome";
  const note=matchedAdvice(latest);
  const mode=access?.mode==="live"?"Live · OpenAI":access?.mode==="mock"?"Mock · offline":"Local simulation";
  const action=(choice:Parameters<typeof act>[0])=>{following.current=true;void act(choice);};
  return <dialog className="glass guide" data-expanded={expanded} ref={dialog} aria-label="Shopping Guide"
    onCancel={event=>{event.preventDefault();event.stopPropagation();props.close();}}>
    <div className="guide-bar">
      <div className="nova-title">
        {!hidden && <Nova pose={pose}/>}
        <div><h2>Nova</h2><span>{access?.enabled?mode:"Shopping Guide"}</span></div>
      </div>
      <button title={hidden?"Show Nova":"Hide Nova"} aria-label={hidden?"Show Nova":"Hide Nova"} onClick={()=>hide(!hidden)}>
        {hidden?<Eye/>:<EyeOff/>}
      </button>
      <button title={expanded?"Compact view":"Expanded view"} aria-label={expanded?"Collapse Guide":"Expand Guide"} onClick={()=>expand(!expanded)}>
        {expanded?<Minimize2/>:<Maximize2/>}
      </button>
      <button aria-label="Minimize Guide" title="Minimize" onClick={()=>minimize("guide")}><Minus/></button>
      <button aria-label="Close Guide" title="Close" onClick={props.close}><X/></button>
    </div>
    <div className="guide-mode">
      <button onClick={()=>show("search")}><Search/>Explore</button>
      <button onClick={()=>show("tour")}><Compass/>Take a tour</button>
      {live && <><button disabled={!!pending} onClick={()=>action("reset")}><RotateCcw/>Reset</button>
        <button disabled={!!pending} onClick={()=>action("end")}>End session</button></>}
    </div>
    <div className="nova-scroll">
      <div className="guide-feed" ref={feed} role="region" aria-label="Conversation" tabIndex={0} onScroll={event=>{
        const list=event.currentTarget;
        const far=list.scrollHeight-list.clientHeight-list.scrollTop>65;
        following.current=!far;
        setAway(far);
      }}>
        {access && (!live || welcome) && <div className="nova-welcome" aria-live="polite">
          <h3>{live?access.priorTurnId?"Continue your search":"What are you looking for?":
            !access.enabled?state==="temporarily-unavailable"?"Guide is temporarily unavailable":"Guide is currently disabled":
            state==="expired"?"Session expired":state==="consent-required"?"Processing consent":"Invitation required"}</h3>
          {live?<p>{access.priorTurnId?"Your previous filters are active. Reset to start fresh.":
            "Tell me what you’ll use your gear for and how much you’d like to spend."}</p>:
          <><p>{access.enabled?external?"Enter your private one-time code.":"Enter your one-time code for up to eight hours of access.":
            "Explore and your cart are still available. Close the Guide to continue shopping."}</p>
            <p>On a shared device, clear your cart and end your session. This browser keeps a cart cookie for 30 days.</p></>}
          {!access.enabled && <button className="control" onClick={props.close}>Continue shopping</button>}
        </div>}
        {external && !live && access?.enabled && <label className="guide-consent">
          <input type="checkbox" name="consent" checked={consent} onChange={e=>setConsent(e.target.checked)}/>
          <span>{access.mode==="mock"?"Offline preview · ":""}I agree to external processing by OpenAI for this session. Your screened current message, active filters, product names, codes, prices, selections and pending quantity may be sent for counting and generation. Do not enter personal, payment or login details. Screening can miss them. Abuse monitoring logs may be retained for up to 30 days or longer for safety or legal reasons. Reset clears my shopping context.</span>
        </label>}
        {live && welcome && <div className="guide-prompts">
          {["Keyboards under ₹4,000","Mice for gaming","Headphones with a mic","Show my cart"].map(value=>
            <button key={value} onClick={()=>suggest(value)}>{value}<ArrowUp/></button>)}
        </div>}
        {live && access?.summary && (access.summary.filters || access.summary.results.length>0) &&
          <details className="guide-context"><summary>Active search</summary>
            {access.summary.filters && <p>{access.summary.filters}</p>}
            <ol>{access.summary.results.map(({name,option,selected},index)=>
              <li key={index}>{name}{option?" · "+option:""}{selected?" (selected)":""}</li>)}</ol>
          </details>}
        {history.map(({message,answer},index)=><section className="nova-exchange" key={answer?.turnId??index}>
          <p className="guide-mine"><span className="sr-only">You · </span>{message}</p>
          {answer && <Answer answer={answer} active={answer===latest && !interrupted && !pending}
            suggest={suggest} inspect={sku=>{
              if(answer===latest) props.onInspect({turn:answer.turnId,sku});
              minimize("guide");
            }}/>}
        </section>)}
        {proposal && !pending && !interrupted && (reviewing?
          <Review proposal={proposal} blocked={blocked} decide={action}/>:
          <p className="nova-retired">This review is no longer active. Request a fresh review.</p>)}
        {receipt && <p className="nova-receipt">{receipt}</p>}
        {(interrupted || receipt || unresolved) && <div className="guide-choices">
          {interrupted && <button disabled={blocked} onClick={()=>action("retry")}>Check original request</button>}
          <button onClick={()=>{props.close();open();}}>View cart</button>
        </div>}
      </div>

    </div>
    <div className="guide-base">
      {away && <button className="nova-latest" onClick={goLatest} aria-label="Scroll to latest"><ArrowDown/>Latest</button>}
      <div role="status" aria-atomic="true" className="guide-status">
        {pending?<><i aria-hidden="true"/>{pending}</>:error || (unresolved?"Check your pending cart change first.":null) ||
          <span className="sr-only">{receipt || latest?.text} {note?.reason} {note?.tradeoff}
            {reviewing && proposal && `Review ${proposal.quantity} × ${proposal.name}, ${proposal.option}, ${proposal.sku}. Line total INR ${proposal.lineTotal}.`}
          </span>}
      </div>
      {!access && !pending && <button className="control" onClick={reconnect}>Reconnect</button>}
      {access?.enabled && !interrupted && <>
        <form onSubmit={event=>{event.preventDefault();action("submit");}}>
          <input key={String(live)} name={live?"message":"invitation"} value={text} onChange={e=>compose(e.target.value)}
            ref={input} aria-label={live?"Message Guide":"Invitation code"} type={live?"text":"password"} autoComplete="off"
            enterKeyHint="send" required maxLength={live?1000:43} placeholder={reviewing?"Change this selection…":live?"Ask Nova about your setup…":"One-time invitation code"}
            readOnly={!!pending}/>
          <button disabled={blocked || (external && !live && !consent)} aria-label={live?"Send message":"Redeem invitation"}><ArrowUp/></button>
        </form>
        <p className="guide-note">{access.mode==="live"?"Live sessions last up to one hour.":"No external AI processing."} Avoid personal information. Filters expire after 30 minutes.</p>
      </>}
    </div>
  </dialog>;
}
