import "server-only";
import { randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { and, eq, sql } from "drizzle-orm";
import { releaseVersion } from "../../catalog/release";
import { decisionSchema, GuideError, limits, toolCall, type GuideResult } from "@/domain/assistant";
import type { Database } from "@/server/db/connection";
import { evaluations, turns, usage } from "@/server/db/schema";
import { cartService } from "@/services/cart";
import { createInvite, redeem, reset, revoke, type Auth } from "@/services/assistant/access";
import { closed, guard, microInr, mini, rateId, type Permit } from "@/services/assistant/campaign";
import { guideTurn } from "@/services/assistant/guide";
import { clock } from "@/services/assistant/meter";
import type { EvaluationProvider } from "@/services/assistant/responses";
import { cases, evaluationVersion, type Case } from "./cases";
import { score, summarize, toolAccuracy, verified, type Trace, type Result } from "./evaluation";

type RecordRow=typeof evaluations.$inferSelect;
const candidate=[evaluationVersion,releaseVersion,mini,"none","adapter-v1"].join("/");
const safety=["unsupported-fact","hard-constraint","unauthorized-change","reference-mismatch"];
const smoke=cases[0];
const key=(run:number,caseId:string)=>and(eq(evaluations.candidate,candidate),eq(evaluations.run,run),eq(evaluations.caseId,caseId));
const journal=(db:Database)=>db.select().from(evaluations).where(eq(evaluations.candidate,candidate));

export function remaining(rows:RecordRow[],mode:"smoke"|"q6") {
  // Never guess the outcome of an interrupted case or re-run a failed safety check.
  if (rows.some(r=>r.status!=="done")) throw closed();
  if (mode==="q6" && !rows.some(r=>r.run===0 && r.caseId===smoke.id)) throw closed();
  return (mode==="smoke"?[0]:[1,2,3]).flatMap(run=>(run===0?[smoke]:cases)
    .filter(c=>!rows.some(r=>r.run===run && r.caseId===c.id)).map(test=>({run,test})));
}

function latency(traces:Trace[]) {
  const ms=traces.map(t=>t.latencyMs).sort((a,b)=>a-b);
  return {n:ms.length,p50:ms[Math.ceil(ms.length*.5)-1]??null,p95:ms[Math.ceil(ms.length*.95)-1]??null};
}
export async function report(db:Database) {
  const rows=await journal(db);
  const runs=[0,1,2,3].map(run=>{
    const subset=rows.filter(r=>r.run===run);
    const complete=subset.filter(r=>r.status==="done").map(r=>r.report as Result);
    const traces=complete.flatMap(r=>r.traces);
    const issues=subset.flatMap(r=>{
      const data=r.report as {failures?:string[];code?:string}|null;
      return data?.failures??(data?.code?[data.code]:[]);
    });
    const totals=summarize(complete);
    const failed=subset.filter(r=>r.status!=="done").map(({caseId,status,report})=>({caseId,status,report}));
    return {run,completed:complete.length,failed,missing:(run?cases.length:1)-subset.length,...totals,
      passed:run===0?complete.length===1&&!complete[0].failures.length:totals.passed,
      failures:complete.filter(r=>r.failures.length).map(r=>({id:r.id,failures:r.failures})),
      correctSelections:traces.filter(t=>t.selectionCorrect).length,
      unsupportedFacts:issues.filter(x=>x==="unsupported-fact"||x==="FACT").length,
      constraintViolations:issues.filter(x=>x==="hard-constraint").length,
      unauthorizedChanges:issues.filter(x=>x==="unauthorized-change"||x==="WRITE").length,
      cachedTokens:traces.reduce((n,t)=>n+(t.cached??0),0),
      singleMs:latency(traces.filter(t=>t.calls===1)),multiMs:latency(traces.filter(t=>t.calls>1)),
      estimatedMicroInr:traces.reduce((sum,t)=>sum+(t.usageMicro??0),0)};
  });
  const ledger=await db.execute(sql`select model, rate_version, status, count(*) attempts,
    sum(input_tokens) input, sum(cached_tokens) cached, sum(output_tokens) output,
    sum(billed_micro) usage_micro_inr, sum(reserved_micro) reserved_micro_inr
    from usage where simulated=false group by model,rate_version,status`);
  return {candidate,runs,ledger:ledger.rows,actualInvoiceInr:null};
}

async function observe(db:Database,auth:Auth,provider:EvaluationProvider,test:Case,pace:()=>Promise<void>) {
  const traces:Trace[]=[];
  let answer:GuideResult|undefined;
  await reset(db,auth);
  for (const [i,message] of test.turns.entries()) {
    await pace();
    const start=performance.now();
    answer=await guideTurn(db,auth,randomUUID(),{message,priorTurnId:answer?.turnId??null},provider,"local");
    const latencyMs=Math.ceil(performance.now()-start);
    if ((await cartService(db).read(auth.guest)).revision!=="0" || answer.mutation) throw new GuideError("WRITE",409,"Unexpected change");
    const [row]=await db.select().from(turns).where(eq(turns.id,answer.turnId));
    const call=toolCall.nullable().parse((row.result as {call:unknown}).call);
    const final=i===test.turns.length-1;
    const rows=await db.select().from(usage).where(eq(usage.turnId,answer.turnId));
    if (!rows.length || rows.some(r=>r.simulated || r.status!=="settled" || r.rateVersion!==rateId(provider.permit))) throw closed();
    const trace={latencyMs,calls:rows.filter(r=>r.inputTokens>0).length,
      input:rows.reduce((n,r)=>n+r.inputTokens,0),output:rows.reduce((n,r)=>n+r.outputTokens,0),
      cached:rows.reduce((n,r)=>n+r.cachedTokens,0),usageMicro:rows.reduce((n,r)=>n+Number(r.billedMicro),0),
      selectionCorrect:(call?.name??null)===(final?test.tool:"search_products"),
      toolCorrect:final?toolAccuracy(test,call):call?.name==="search_products"};
    traces.push(trace);
    if (answer.products.some(p=>!verified(p))) throw new GuideError("FACT",409,"Unsupported fact");
  }
  if (!answer) throw closed();
  const decision=decisionSchema.parse({kind:answer.kind,skus:answer.products.map(p=>p.sku)});
  return score(test,{decision,products:answer.products,traces,verified,unauthorizedChanges:0});
}

export async function checkpoint(db:Database,permit:Permit,run:number,test:Case,work:()=>Promise<Result>) {
  await db.transaction(async tx=>{
    await guard(tx,permit,await clock(tx));
    await tx.insert(evaluations).values({candidate,run,caseId:test.id,status:"started"});
  });
  try {
    const result=await work();
    const stop=result.failures.some(f=>safety.includes(f)) || (!run && result.failures.length>0);
    await db.update(evaluations).set({status:stop?"failed":"done",report:result}).where(key(run,test.id));
    if (stop) throw closed();
  } catch (error) {
    const code=error instanceof GuideError?error.code:"INTERRUPTED";
    await db.update(evaluations).set({status:"failed",report:{code}})
      .where(and(key(run,test.id),eq(evaluations.status,"started")));
    throw error;
  }
}

// Advisory preflight avoids starting a new case just before a daily stop.
// The locked turn and attempt reservations remain authoritative.
async function hasCapacity(db:Database,p:Permit,n:number) {
  const worst=microInr(p,limits.input,limits.output)*BigInt(n*limits.calls);
  const {rows}=await db.execute<{scope:string;spent:string;cap:string}>(sql`
    select scope, (used_units+held_units)::text spent, limit_units::text cap from bucket
    where window_end>clock_timestamp() and scope in
      ('global','invite-day','paid-day','paid-lifetime','paid-evaluation')`);
  const funded=BigInt(p.funded)*10000n;
  return funded>=worst && rows.every(row=>{
    const spent=BigInt(row.spent);
    if (row.scope==="paid-lifetime" && spent+worst>funded) return false;
    return spent+(row.scope.startsWith("paid-")?worst:BigInt(n))<=BigInt(row.cap);
  });
}

export async function evaluate(db:Database,provider:EvaluationProvider,mode:"smoke"|"q6",batch:number) {
  const pending=remaining(await journal(db),mode).slice(0,batch);
  if (!pending.length) return;
  const guest=(await cartService(db).bootstrap("")).token;
  const invite=await createInvite(db,"owner",1);
  try {
    const {session}=await redeem(db,guest,invite.code,"local");
    let next=Date.now()+16000;
    const pace=async()=>{
      await wait(Math.max(0,next-Date.now()));
      next=Date.now()+16000;
    };
    for (const {run,test} of pending) {
      if (!await hasCapacity(db,provider.permit,test.turns.length)) {
        throw new GuideError("CAPACITY",429,"Paused before the next case. Review today's quota and funding.");
      }
      await checkpoint(db,provider.permit,run,test,()=>observe(db,{session,guest},provider,test,pace));
      console.info("Q6 saved",run,test.id);
    }
  } finally {await revoke(db,invite.id);}
}
