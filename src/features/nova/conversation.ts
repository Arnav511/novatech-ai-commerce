import {useEffect,useRef,useState} from "react";
import {useCart} from "@/features/cart/cart";
import {bootstrap} from "@/features/cart/client";
import type {GuideResult} from "@/domain/assistant";
import type {CartView} from "@/domain/cart";

// Presentation boundary for the optional fields in 93a63ec. No new wire fields
// are sent. Replace these intersections with the shared types at integration.
export type Reply=GuideResult & {
  advice?:{sku:string;reason:string;tradeoff?:string};
  missingQuantity?:{sku:string;name:string;option:string};
};
type AccessState="disabled"|"invitation-required"|"consent-required"|"active"|"expired"|"temporarily-unavailable";
type Attempt={message:string;path:string;key:string;body:object};
type Receipt={operationKey:string;text:string;cart:CartView};
export type Access={state?:AccessState;enabled:boolean;mode?:"simulation"|"live"|"mock";expiresAt?:string;priorTurnId?:string|null;contextUntil?:string;summary?:GuideResult["summary"]};
export type Exchange={message:string;answer?:Reply};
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


export type Memory={history:Exchange[];draft:string;until?:number;operation?:string};
type Inspection={turn:string;sku:string}|null;
export type ConversationProps={
  initialDraft:string;memoryRef:React.RefObject<Memory>;
  inspection:Inspection;onInspect:(value:Inspection)=>void;
};
type Action="submit"|"reset"|"end"|"confirm"|"cancel"|"retry";

function deadline(status?:Access) {
  if(!status?.expiresAt) return;
  return Math.min(Date.parse(status.contextUntil??status.expiresAt),Date.parse(status.expiresAt));
}

// A1–A4. A visual selection is never authorization. Only the latest server
// result may carry a review, and only its original proof can be submitted.
export function useConversation({initialDraft,memoryRef,inspection,onInspect}:ConversationProps) {
  const {syncGuide,cart,busy,unresolved}=useCart();
  const [retry,setRetry]=useState<Attempt>();
  const [recovery,setRecovery]=useState<string>();
  const [receipt,setReceipt]=useState("");
  const [text,setText]=useState("");
  const [access,setAccess]=useState<Access>();
  const [history,setHistory]=useState<Exchange[]>([]);
  const [pending,setPending]=useState("Checking access…");
  const [error,setError]=useState("");
  const [consent,setConsent]=useState(false);
  const [refresh,recheck]=useState(0);
  const live=!!access?.enabled && !!access.expiresAt;
  const external=access?.mode==="live" || access?.mode==="mock";
  const csrf=useRef("");
  const lock=useRef(false);
  const mounted=useRef(false);
  const latest=history.at(-1)?.answer;
  const proposal=latest?.kind==="proposal"?latest.proposal:undefined;
  const [expired,setExpired]=useState("");
  const until=deadline(access);
  const blocked=!!pending || busy || unresolved;
  const reviewing=proposal && !retry && !recovery && expired!==proposal.id &&
    proposal.expected===cart?.revision && latest?.turnId===access?.priorTurnId;

  function compose(value:string) {
    setText(value);
    if(live) memoryRef.current.draft=value;
  }
  useEffect(()=>{
    mounted.current=true;
    let current=true;
    async function check() {
      const status=await request<Access>("session");
      if (!current || !status) return;
      const memory=memoryRef.current;
      if(status.enabled && status.expiresAt) {
        const session=await bootstrap();
        if (!current) return;
        csrf.current=session.csrf;
        syncGuide(session);
        const fresh=!memory.until || memory.until>Date.now();
        if(fresh && status.priorTurnId && memory.history.at(-1)?.answer?.turnId===status.priorTurnId)
          setHistory(memory.history);
        else memory.history=[];
        memory.until=deadline(status);
        memory.draft=initialDraft || (fresh?memory.draft:"");
        setText(memory.draft);
      } else {
        memory.history=[];
        // Preserve only the shopping draft across an invitation prompt.
        // A previous authenticated session's text and codes must not carry over.
        memory.draft=initialDraft || (memory.until?"":memory.draft);
        memory.until=undefined;
      }
      setAccess(status);
      const key=memory.operation??readPending();
      if(key && status.enabled && status.expiresAt && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(key)) {
        setRecovery(key);
        setError("An earlier request was interrupted. Check for a committed addition before repeating it.");
      } else if(key) {
        if(status.enabled) {forget(key);memory.operation=undefined;}
        setError("The original request cannot be verified. Inspect your cart before repeating it.");
      }
    }
    check().catch(e=>{if(current)setError(feedback(e));}).finally(()=>{if(current)setPending("");});
    return ()=>{current=false;mounted.current=false;};
  },[syncGuide,memoryRef,initialDraft,refresh]);

  useEffect(()=>{
    if(!until || pending) return;
    const timer=setTimeout(()=>{
      memoryRef.current.history=[];
      memoryRef.current.draft="";
      setHistory([]);
      setRetry(undefined);
      setRecovery(undefined);
      setConsent(false);
      setText("");
      setReceipt("");
      setAccess(undefined);
      setError("Your Guide session or search context expired. Reconnect to continue.");
    },Math.max(0,until-Date.now()));
    return ()=>clearTimeout(timer);
  },[until,pending,memoryRef]);
  useEffect(()=>{
    if(!proposal) return;
    const timer=setTimeout(()=>setExpired(proposal.id),Math.max(0,Date.parse(proposal.expiresAt)-Date.now()));
    return ()=>clearTimeout(timer);
  },[proposal]);

  function reconnect() {
    setPending("Checking access…");
    setError("");
    recheck(n=>n+1);
  }

  async function act(action:Action) {
    if(lock.current || blocked || !access?.enabled) return;
    const message=text.trim();
    if(action==="submit" && (!message || retry || recovery || (!live && external && !consent))) return;
    if((action==="confirm" || action==="cancel") &&
       (!reviewing || !proposal || Date.parse(proposal.expiresAt)<=Date.now())) return;
    if(until && Date.now()>=until) return;
    lock.current=true;
    const memory=memoryRef.current;
    const clearOperation=(key?:string)=>{
      forget(key);
      if(key && memory.operation===key) memory.operation=undefined;
    };
    setError("");
    setReceipt("");
    setPending(action==="submit" && live?"Checking the catalog…":action==="confirm"?"Confirming addition…":
      action==="retry"?"Checking original request…":"Updating Guide…");
    let attempt:Attempt|undefined;
    try {
      if(action==="reset" || action==="end") {
        await request(action==="end"?"session":"context","DELETE",csrf.current,{});
        clearOperation(recovery??retry?.key);
        setRecovery(undefined);
        memory.history=[];
        memory.draft="";
        setHistory([]);
        onInspect(null);
        setRetry(undefined);
        setConsent(false);
        setAccess({enabled:true,mode:access.mode,expiresAt:action==="end"?undefined:access.expiresAt});
        setText("");
      } else if(action==="retry" && recovery) {
        const result=await request<Receipt>("recovery","POST",csrf.current,{operationKey:recovery},recovery);
        if(!result || result.operationKey!==recovery) throw new Error();
        syncGuide({csrf:csrf.current,cart:result.cart});
        if(!mounted.current) return;
        clearOperation(recovery);
        setRecovery(undefined);
        setReceipt(result.text);
      } else if(!live) {
        const session=await bootstrap();
        csrf.current=session.csrf;
        syncGuide(session);
        const status=await request<Access>("session","POST",csrf.current,external?{code:message,consent}:{code:message});
        setAccess(status);
        memory.until=deadline(status);
        setText(status?.expiresAt?memory.draft:"");
      } else {
        if(action==="retry") attempt=retry;
        else if(action==="submit") {
          attempt={path:"turns",key:crypto.randomUUID(),message,
            body:{message,priorTurnId:access.priorTurnId??null,cartRevision:cart?.revision,
              inspectedSku:inspection && inspection.turn===access.priorTurnId?inspection.sku:undefined}};
          onInspect(null);
        } else if(proposal) {
          attempt={path:"actions/"+proposal.id,key:crypto.randomUUID(),message:history.at(-1)!.message,
            body:{decision:action,proof:proposal.proof,expected:proposal.expected,turnId:access.priorTurnId}};
        }
        if(!attempt) return;
        // Retire the old proof immediately, including for corrections, education
        // and interrupted decisions. A retry holds only the original request.
        if(proposal) setExpired(proposal.id);
        const past=history.slice(-5).map(turn=>turn.answer?.proposal?
          {...turn,answer:{...turn.answer,proposal:undefined}}:turn);
        const next:Exchange[]=action==="submit"?[...past,{message}]:history;
        memory.history=[];
        memory.draft="";
        setHistory(next);
        setText("");
        if(action==="submit" || action==="confirm") {
          memory.operation=attempt.key;
          remember(attempt.key);
        }
        const answer=await request<Reply>(attempt.path,"POST",csrf.current,attempt.body,attempt.key);
        if(!answer) throw new Error();
        if(answer.mutation) syncGuide({csrf:csrf.current,cart:answer.mutation.cart});
        if(!mounted.current) return;
        clearOperation(attempt.key);
        const completed=[...next.slice(0,-1),{message:attempt.message,answer}];
        memory.history=completed;
        setHistory(completed);
        const updated={...access,priorTurnId:answer.turnId,contextUntil:answer.expiresAt,summary:answer.summary??access.summary};
        memory.until=deadline(updated);
        setAccess(updated);
        setRetry(undefined);
      }
    } catch(e) {
      if(!mounted.current) return;
      if(attempt?.path==="turns") setAccess(current=>current && {...current,summary:undefined});
      if(attempt && (!(e instanceof Failure) || e.status>=500)) {
        setRetry(attempt);
        setError(e instanceof Failure?e.message:"Connection interrupted. Check the original request before repeating it.");
        return;
      }
      clearOperation(attempt?.key);
      setRetry(undefined);
      if(e instanceof Failure && e.status===401) {
        clearOperation(recovery);
        memory.history=[];
        if(live) memory.draft="";
        setRecovery(undefined);
        setConsent(false);
        setText("");
        setAccess({enabled:true,mode:access.mode,state:live?"expired":undefined});
        setHistory([]);
        onInspect(null);
      } else if(attempt?.path==="turns") {
        setHistory(action==="retry"?history.slice(0,-1):history);
        compose(attempt.message);
      }
      setError(feedback(e));
    } finally {lock.current=false;setPending("");}
  }
  return {act,history,latest,access,proposal,reviewing,blocked,pending,error,receipt,consent,setConsent,
    live,external,text,compose,interrupted:!!(retry || recovery),reconnect,unresolved};
}
