import {createHash} from "node:crypto";
import {z} from "zod";
import {diagnosticApproval} from "@/domain/guide-diagnostic";
const closed=()=>new Error("Phase access denied");

// A1–A4, Q2/Q5. A temporary restriction on an existing campaign, never a new bucket.
export const phaseId=z.enum(["A","B","C"]);
export type Phase=z.infer<typeof phaseId>;
export const texts={A:6,B:12,C:3};
export const eventLimit=1260000;
export const bound=(phase:Phase)=>texts[phase]*eventLimit;
export function approval(env:NodeJS.ProcessEnv,phase:Phase,attempt:string,candidate:string) {
  const scope=[candidate,phase,z.uuid().parse(attempt)].join(":");
  if (env.APPROVED_CONVERSATION_CANDIDATE!==candidate || env.GUIDE_PHASE_APPROVAL!==scope ||
      env.GUIDE_DIAGNOSTIC_APPROVAL!==diagnosticApproval ||
      env.GUIDE_RETENTION_APPROVAL!==scope+":"+diagnosticApproval+":7d" ||
      env.GUIDE_OPERATIONS_APPROVAL!==scope+":operations-v2:7d" ||
      env.APPROVED_DIAGNOSTIC_MICRO_INR!==String(bound(phase)) ||
      (phase==="C" && env.GUIDE_FOLLOWUP_REVIEW!==scope+":reference-transfer") ||
      (env.GUIDE_CEILING_APPROVAL && env.GUIDE_CEILING_APPROVAL!==scope+":30000000") ||
      (env.GUIDE_CONTINUE_APPROVAL && env.GUIDE_CONTINUE_APPROVAL!==scope)) throw closed();
  return {cap:env.GUIDE_CEILING_APPROVAL?30000000:10000000,independent:!!env.GUIDE_CONTINUE_APPROVAL};
}
export function phaseCap(start:number,phase:Phase,cap:number) {
  if (!Number.isSafeInteger(start) || start<0 || ![10000000,30000000].includes(cap) || start+bound(phase)>cap)
    throw closed();
  return start+bound(phase);
}
export const digest=(message:string)=>createHash("sha256").update(message).digest("hex");
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const config=z.strictObject({
  phase:phaseId,attempt:z.uuid(),start:z.int().nonnegative(),activation:z.uuid(),
  cases:z.array(z.strictObject({invite:z.uuid(),token:hash,messages:z.array(hash).min(1).max(4),
    decision:z.enum(["confirm","cancel"]).optional()})).min(1).max(3),
});
export function phaseSession(env:NodeJS.ProcessEnv,headers:Headers) {
  if (!env.GUIDE_PHASE_CONFIG) return;
  const c=config.parse(JSON.parse(env.GUIDE_PHASE_CONFIG));
  const entry=c.cases.find(v=>v.token===headers.get("x-guide-case"));
  if (!entry || env.GUIDE_ACTIVATION!==c.activation || !env.APPROVED_CONVERSATION_CANDIDATE ||
      c.cases.flatMap(v=>v.messages).length!==texts[c.phase]) throw closed();
  const {cap}=approval(env,c.phase,c.attempt,env.APPROVED_CONVERSATION_CANDIDATE);
  return {invite:entry.invite,limit:phaseCap(c.start,c.phase,cap),
    check(action:string,body:unknown) {
      if (action==="turn" && entry.messages.includes(digest(z.object({message:z.string()}).parse(body).message))) return;
      if (action==="decision" && entry.decision && z.object({decision:z.string()}).parse(body).decision===entry.decision) return;
      if (action==="recovery" && entry.decision==="confirm") return;
      throw closed();
    }};
}
