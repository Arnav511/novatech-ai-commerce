import "server-only";
import {AsyncLocalStorage} from "node:async_hooks";
import {mkdirSync,writeFileSync} from "node:fs";
import {GuideError,timeout} from "@/domain/assistant";

type Stage="screen"|"interpret"|"reserve"|"count"|"dispatch"|"generation"|"validate"|"catalog"|
  "persist"|"settle"|"admission"|"deadline"|"result";
type Event={stage:Stage;elapsed:number;remaining:number;duration?:number;attempt?:number;
  providerRequestId?:string;providerResponseId?:string;usageId?:string;status?:number};
type Timing={start:number;now:()=>number;signal:AbortSignal;external?:AbortSignal;events:Event[]};
const state=new AsyncLocalStorage<Timing>();
export function record(stage:Stage,details:Omit<Event,"stage"|"elapsed"|"remaining">={}) {
  const t=state.getStore();
  if (!t || t.events.length>=64) return;
  const elapsed=Math.round(t.now()-t.start);
  t.events.push({stage,elapsed,remaining:Math.max(0,12000-elapsed),...details});
}
export function timer(stage:Stage) {
  const t=state.getStore(),start=t?.now()??0;
  return (fields:Parameters<typeof record>[1]={})=>{
    if (t) record(stage,{...fields,duration:Math.round(t.now()-start)});
  };
}
export function providerId(value:unknown,kind:"request"|"response") {
  if (typeof value!=="string" || value.length>100) return;
  const pattern=kind==="request"?/^(?:req_[a-zA-Z0-9_-]+|[0-9a-f-]{32,36})$/:/^resp_[a-zA-Z0-9_-]+$/;
  return pattern.test(value)?value:undefined;
}
// Admission heuristic, not an upstream latency promise. Keep 1.5 s for local
// validation, settlement and persistence, 4 s for inference and 1 s for counting.
export function requireTime(stage:"reserve"|"count"|"dispatch"|"commit") {
  const t=state.getStore();
  if (!t) return;
  const minimum={reserve:6750,count:6500,dispatch:5500,commit:0}[stage];
  if (t.signal.aborted || 12000-(t.now()-t.start)<=minimum) {
    record("deadline");
    throw timeout();
  }
}
export type Monitor={external?:AbortSignal;now?:()=>number;events?:Event[];applicationRequestId?:string};
export async function timedTurn<T>(options:Monitor,work:(signal:AbortSignal)=>Promise<T>):Promise<T> {
  const {external,now=()=>performance.now(),events=[],applicationRequestId}=options;
  const limit=AbortSignal.timeout(12000);
  const signal=external?AbortSignal.any([external,limit]):limit;
  const start=now(),at=new Date().toISOString();
  return state.run({start,now,signal,events,external},async()=>{
    let outcome="completed";
    try {return await work(signal);}
    catch (e) {
      outcome=external?.aborted?"canceled":limit.aborted || e instanceof GuideError && e.code==="TIMEOUT"?
        "timeout":"failed";
      throw e;
    } finally {
      record("result");
      if (applicationRequestId && /^[0-9a-f-]{36}$/.test(applicationRequestId)) {
        try {
          const dir=".conversation-journal/operations";
          mkdirSync(dir,{recursive:true});
          writeFileSync(dir+"/"+applicationRequestId+".json",JSON.stringify({applicationRequestId,at,outcome,events}),
            {flag:"wx",mode:0o600});
        } catch {console.warn("Guide diagnostic unavailable",applicationRequestId);}
      }
    }
  });
}
