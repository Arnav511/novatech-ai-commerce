import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {z} from "zod";
import {plan,requireSafe,type Metric,type Pilot,type StepStatus} from "./pilot";
import {candidate} from "./contract";
import {version,PilotFailure,type Assessment} from "./pilot-assessment";

export type Audit={microINR:number;input:number;output:number;held:number;unresolved:number};
export const root=".conversation-journal/attempts";
export const original="shopping-conversations-v1/nova-catalog-v1/gpt-5.4-mini-2026-03-17/none/browser-v4/screened-message-v1/1cbca980d2abad0eb323a5284d891665e6a6a0e8f3e3687561902b9cc0113db7";
const read=(path:string)=>JSON.parse(readFileSync(path,"utf8"));
function save(path:string,data:unknown) {
  writeFileSync(path,JSON.stringify(data),{flag:"wx",mode:0o600});
}
export function reviewAttempt(attempt:string,reviewId:string,base=root) {
  z.uuid().parse(reviewId);
  mkdirSync(base,{recursive:true});
  if (attempt==="legacy-R01") {
    const path=join(base,"..",original,"R01.started.json");
    const initial=read(path);
    requireSafe(initial.candidate===original && initial.id==="R01" && initial.initial.microINR===9667350 &&
      !existsSync(join(base,"..",original,"R01.done.json")));
    save(join(base,"legacy-R01.json"),{...initial,attempt,reviewId,status:"failed",lastCompleted:0,
      failedStep:1,classification:"timeout",source:"owner-reviewed incident",at:new Date().toISOString()});
    return;
  }
  const dir=join(base,z.uuid().parse(attempt));
  const start=read(join(dir,"started.json"));
  requireSafe(start.attempt===attempt && !existsSync(join(dir,"completed.json")));
  save(join(dir,"reviewed.json"),{attempt,reviewId,at:new Date().toISOString(),status:"failed",
    interrupted:!existsSync(join(dir,"failed.json"))});
}

export function beginAttempt(id:string,attempt:string,initial:Audit,base=root,measurement:string=version) {
  z.uuid().parse(attempt);
  const legacy=read(join(base,"legacy-R01.json"));
  requireSafe(legacy.status==="failed" && legacy.candidate===original && z.uuid().safeParse(legacy.reviewId).success);
  for (const name of readdirSync(base)) {
    if (name==="legacy-R01.json") continue;
    const dir=join(base,z.uuid().parse(name));
    const start=read(join(dir,"started.json"));
    if (existsSync(join(dir,"completed.json"))) {
      requireSafe(start.candidate!==candidate || start.id!==id);
    } else requireSafe(read(join(dir,"reviewed.json")).attempt===name);
  }
  const dir=join(base,attempt);
  mkdirSync(dir); // O_EXCL equivalent for this identity, even across case IDs.
  const meta={candidate,id,attempt,initial,measurement};
  const put=(key:string,data:object)=>save(join(dir,key+".json"),{...meta,...data,at:new Date().toISOString()});
  put("started",{status:"started"});
  return put;
}

export function openAttempt(id:Pilot,attempt:string,initial:Audit,base=root) {
  const put=beginAttempt(id,attempt,initial,base);
  let current:StepStatus={step:0},lastCompleted=0;
  const count=plan(id).length;
  return {
    observe:(step:StepStatus)=>{current=step;},
    interpretation:(step:number,status:string,assessment:Assessment,skus:string[])=>put("meaning-"+step,{step,status,assessment,skus}),
    record(metric:Metric,now:Audit,previous:Audit) {
      requireSafe(metric.turn===lastCompleted+1 && metric.turn===current.step);
      put("step-"+metric.turn,{...current,...metric,status:"passed",accounting:now,accountingCheck:"passed",
        usageMicroINR:now.microINR-previous.microINR,input:now.input-previous.input,output:now.output-previous.output});
      lastCompleted=metric.turn;
    },
    complete(final:Audit) {
      requireSafe(lastCompleted===count);
      put("completed",{status:"completed",lastCompleted,final});
    },
    fail(error:unknown,final?:Audit) {
      const failedStep=current.step>lastCompleted?current.step:null;
      const classification=current.code==="TIMEOUT" || current.http===504?"timeout":
        current.code==="CANCELED"?"canceled":current.http && current.http>=400?"http":
        error instanceof Error && error.name==="TimeoutError"?"browser-timeout":
        error instanceof Error && /closed|abort|cancel/i.test(error.message)?"interrupted":
        current.http?"validation-or-accounting":"prerequisite-or-transport";
      const outcomes=Array.from({length:count},(_,i)=>i<lastCompleted?"passed":!failedStep?"untested":
        i+1===failedStep?"failed":"blocked");
      const assertion=error instanceof PilotFailure?error.assertion:undefined;
      const subsystem=assertion?.split(".")[0];
      const failureType=!assertion?"unclassified":subsystem==="accounting"?"accounting":
        assertion.endsWith(".untested") || assertion==="reference.prerequisite"?"measurement":"application-check";
      put("failed",{...current,lastCompleted,failedStep,status:"failed",classification,assertion,subsystem,failureType,
        accountingCheck:subsystem==="accounting"?"failed":"untested",outcomes,final:final??null});
      return {id,attempt,failedStep,lastCompleted,classification,http:current.http,code:current.code};
    }
  };
}
