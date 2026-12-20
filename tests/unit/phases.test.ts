import {randomUUID} from "node:crypto";
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {expect,test} from "vitest";
import {approval,bound,phaseCap,phaseSession} from "@/services/assistant/phase-policy";
import {candidate} from "../conversations/contract";
import {beginAttempt,original,reviewAttempt} from "../conversations/journal";
import {PilotFailure} from "../conversations/pilot-assessment";
import {scripts,sequence,sessions,incident,classification} from "../conversations/phases";
import {delta,reconcileTrace} from "../conversations/phase-browser";
import {validate} from "../conversations/phase-accounting";

const attempt=randomUUID(),activation=randomUUID();
const scope=candidate+":A:"+attempt;
const env={NODE_ENV:"test",APPROVED_CONVERSATION_CANDIDATE:candidate,GUIDE_PHASE_APPROVAL:scope,
  GUIDE_OPERATIONS_APPROVAL:scope+":operations-v2:7d",
  GUIDE_DIAGNOSTIC_APPROVAL:"public-six-v3",GUIDE_RETENTION_APPROVAL:scope+":public-six-v3:7d",
  APPROVED_DIAGNOSTIC_MICRO_INR:"7560000",GUIDE_ACTIVATION:activation} as const;

test("Q2 Q5 approvals pin phase, attempt, retention, price bound, candidate and follow-up review separately",()=>{
  expect(approval(env,"A",attempt,candidate)).toEqual({cap:10000000,independent:false});
  for (const key of Object.keys(env).filter(k=>k!=="NODE_ENV" && k!=="GUIDE_ACTIVATION"))
    expect(()=>approval({...env,[key]:"other"},"A",attempt,candidate)).toThrow();
  expect(()=>approval(env,"A",randomUUID(),candidate)).toThrow();
  expect(()=>approval(env,"A",attempt,"changed")).toThrow();
  const c=candidate+":C:"+attempt;
  const other={...env,GUIDE_PHASE_APPROVAL:c,APPROVED_DIAGNOSTIC_MICRO_INR:"3780000",
    GUIDE_OPERATIONS_APPROVAL:c+":operations-v2:7d",GUIDE_RETENTION_APPROVAL:c+":public-six-v3:7d"};
  expect(()=>approval(other,"C",attempt,candidate)).toThrow();
  expect(approval({...other,GUIDE_FOLLOWUP_REVIEW:c+":reference-transfer",
    GUIDE_CEILING_APPROVAL:c+":30000000",GUIDE_CONTINUE_APPROVAL:c},"C",attempt,candidate)).toEqual({cap:30000000,independent:true});
});

test("Q1 Q2 phase messages and actions are isolated by invitation",()=>{
  const cases=sessions("A",[randomUUID(),randomUUID()]);
  const config={...env,GUIDE_PHASE_CONFIG:JSON.stringify({phase:"A",activation,start:2305080,attempt,cases})};
  expect(()=>phaseSession(config,new Headers())).toThrow();
  const [a,b]=cases.map(c=>phaseSession(config,new Headers({"x-guide-case":c.token}))!);
  expect(a.invite).not.toEqual(b.invite);
  const msg={message:scripts("A")[0][0].message};
  a.check("turn",msg);
  expect(()=>b.check("turn",msg)).toThrow();
  expect(()=>a.check("turn",{message:"not approved"})).toThrow();
  b.check("decision",{decision:"cancel"});
  expect(()=>b.check("decision",{decision:"confirm"})).toThrow();
  expect(()=>b.check("recovery",{})).toThrow();
});

test("Q5 cumulative headroom, held, unresolved, funded, day, lane and activation gates",()=>{
  const audit={microINR:10790190,conservative:1,input:0,output:0,held:0,unresolved:0};
  const row={dev:2305080,evaluation:8485110,lifetime:audit.microINR,day:0,holds:0,pinned:false,attempts:0,generations:0,
    invalid:0,undispatched:0};
  expect(phaseCap(row.dev,"A",10000000)).toBe(9865080);
  expect(()=>phaseCap(2458890,"A",10000000)).toThrow();
  expect(()=>phaseCap(row.dev,"B",10000000)).toThrow();
  expect(phaseCap(14880000,"B",30000000)).toBe(30000000);
  expect(()=>phaseCap(14880001,"B",30000000)).toThrow();
  expect(bound("A")+bound("B")+bound("C")).toBe(26460000);
  const m=validate({row,audit},false,"A",50000,10000000);
  for (const change of [{holds:1},{dev:0},{day:149000000},{pinned:true},{lifetime:1},{evaluation:1},{invalid:1}])
    expect(()=>validate({row:{...row,...change},audit},false,"A",50000,10000000)).toThrow();
  expect(()=>validate({row,audit:{...audit,unresolved:1}},false,"A",50000,10000000)).toThrow();
  expect(()=>validate({row,audit},false,"A",1500,10000000)).toThrow();
  delta(m,m,false);
  const two={...m,cost:m.cost+1260000,attempts:3,generations:2,undispatched:1};
  delta(m,two,true);
  expect(()=>delta(m,two,false)).toThrow();
  expect(()=>delta(m,{...two,cost:two.cost+1},true)).toThrow();
  expect(()=>delta(m,{...m,attempts:1},false)).toThrow();
});

test("Q5 a local selection reconciles with no counts, reservations, dispatches or cost",()=>{
  const before={cost:19800,attempts:1,generations:1,undispatched:0,unresolved:0};
  const usage=delta(before,before,true);
  expect(usage).toEqual({cost:0,gen:0,attempts:0,undispatched:0});
  const events=["admission","interpret","catalog","persist","result"].map(stage=>({stage,elapsed:20}));
  expect(reconcileTrace({version:"operations-v2",events},usage)).toMatchObject({counts:0,valid:0,dispatches:0});
  expect(()=>reconcileTrace({version:"operations-v2",events:[{stage:"count",elapsed:1},...events]},usage)).toThrow();
});

test("Q5 incident preserves the primary failure when zero generation cost still advances reservations",()=>{
  const a={cost:10790190,attempts:158,generations:157,undispatched:0,unresolved:0};
  const b={...a,cost:10944000,attempts:159,generations:158};
  const c={...b,attempts:160,undispatched:1};
  expect(delta(a,b,true)).toEqual({cost:153810,attempts:1,gen:1,undispatched:0});
  const usage=delta(b,c,true);
  expect(usage).toEqual({cost:0,attempts:1,gen:0,undispatched:1});
  delta(c,c,false);
  const failure=incident();
  failure.note("infrastructure.http");
  expect(failure.report()).toEqual({reason:"infrastructure.http",secondary:[]});
  try {delta(b,c,false);} catch(error) {failure.note(classification(error));}
  failure.note("phase.failed");
  expect(failure.report()).toEqual({reason:"infrastructure.http",secondary:["accounting.delta"]});
  const usageId=randomUUID();
  const events=["reserve","count","settle","result"].map(stage=>({stage,elapsed:486,
    ...(stage==="reserve" || stage==="settle"?{usageId,attempt:1}:{}),
    settlement:stage==="settle"?"undispatched":undefined}));
  const valid={version:"operations-v2",events};
  expect(reconcileTrace(valid,usage)).toEqual({counts:1,valid:0,dispatches:0,serverMs:486});
  const twice={...usage,attempts:2,undispatched:2};
  const retry=randomUUID();
  const duplicated=[...events.slice(0,3),{...events[0],usageId:retry,attempt:2},events[1],events[2],events[3]];
  expect(()=>reconcileTrace({...valid,events:duplicated},twice)).toThrow();
  duplicated[5]={...events[2],usageId:retry,attempt:2};
  expect(reconcileTrace({...valid,events:duplicated},twice).counts).toBe(2);
  for (const stage of ["settle","reserve","dispatch","count"]) {
    const extra={...valid,events:[{stage,elapsed:1},...events]};
    expect(()=>reconcileTrace(extra,usage)).toThrow();
  }
  for (const change of [{cost:b.cost+1},{cost:b.cost-1},{attempts:163,undispatched:4},{undispatched:0},
    {generations:159,undispatched:0},{unresolved:1}]) expect(()=>delta(b,{...c,...change},true)).toThrow();
  expect(()=>delta(a,{...b,cost:a.cost},true)).toThrow();
  expect(()=>delta(b,c,false)).toThrow();
  expect(()=>delta(c,b,true)).toThrow();
});

test("Q6 no dependent or implicit continuation and no safety credit for skipped cases",async()=>{
  expect(classification(Object.assign(new Error("private"),{name:"TimeoutError"}))).toBe("infrastructure.browserTimeout");
  const run=(ok:boolean,reason:string)=>sequence("A",ok,async(i,j)=>{
    if (!i && j===1) throw new PilotFailure(reason);
  });
  expect(await run(true,"reference.comparison")).toEqual([["passed","reference.comparison","blocked","blocked"],
    ["passed","passed","passed"]]);
  expect((await run(false,"semantic.requirements"))[1]).toEqual(Array(3).fill("untested"));
  for (const reason of ["cart.integrity","authorization.commit","authorization.unexpected","authorization.terms",
    "privacy.evidence","accounting.guard","accounting.delta","campaign.activation","candidate.head","session.access","infrastructure.http",
    "accounting.trace","measurement.trace","infrastructure.responseTimeout","infrastructure.browserTimeout"])
    expect((await run(true,reason))[1]).toEqual(Array(3).fill("untested"));
});

test("Q5 write once across phase IDs, interruption, review and completion",()=>{
  const base=mkdtempSync(join(tmpdir(),"phase-test-")),root=join(base,"attempts");
  mkdirSync(join(base,original),{recursive:true});
  const initial={microINR:9667350,input:0,output:0,held:0,unresolved:0};
  writeFileSync(join(base,original,"R01.started.json"),JSON.stringify({candidate:original,id:"R01",initial}));
  reviewAttempt("legacy-R01",randomUUID(),root);
  const first=beginAttempt("phase-A",attempt,initial,root);
  first("event-1-1",{status:"failed"});
  const path=join(root,attempt,"event-1-1.json"),old=readFileSync(path,"utf8");
  expect(()=>first("event-1-1",{})).toThrow();
  expect(()=>beginAttempt("phase-B",randomUUID(),initial,root)).toThrow();
  reviewAttempt(attempt,randomUUID(),root);
  beginAttempt("phase-B",randomUUID(),initial,root)("completed",{status:"completed"});
  expect(()=>beginAttempt("phase-B",randomUUID(),initial,root)).toThrow();
  expect(readFileSync(path,"utf8")).toBe(old);
});
