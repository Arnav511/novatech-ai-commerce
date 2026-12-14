import {randomBytes,randomUUID} from "node:crypto";
import {mkdirSync,writeFileSync} from "node:fs";
import {afterAll,beforeAll,expect,test,vi} from "vitest";
import {candidate,categories,expectations,scenario,type Scenario} from "./contract";
import {readFileSync} from "node:fs";
import {adaptive,goals,sequences,type PublicReply} from "./simulation";
import {holdout} from "./contract";
import {development} from "./development";
import {start,close,checkFixture,withShopper} from "./offline";
import {summarizeV2} from "./measurement";

vi.mock("server-only",()=>({}));
beforeAll(async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  await start();
});
afterAll(async()=>{await close();vi.unstubAllEnvs();});

type Result=import("./offline").Measured;
async function simulate(g:typeof goals[number]) {
  return withShopper(async step=>{
    const inputs:Scenario={id:g.id,persona:g.persona,objective:g.objective,difficulty:"context",steps:[]};
    const history:PublicReply[]=[],turns:Result[]=[];
    for (let n=0;n<g.maxMessages;n++) {
      const next=adaptive(g,history);
      if (!next) break;
      inputs.steps.push(next);
      const turn=await step(expectations(inputs).at(-1)!);
      turns.push(turn);
      const {kind,ids,position,error}=turn.actual;
      history.push({kind:next.state==="reset"?"reset":kind,ids,position,error});
      if (turn.failed.length) break;
    }
    return {inputs,turns};
  });
}
async function execute(s:Scenario) {
  return withShopper(async step=>{
    const turns:Result[]=[];
    for (const e of expectations(s)) turns.push(await step(e));
    return turns;
  });
}
function summary(s:Scenario,turns:Result[]) {
  const failures=turns.flatMap((t,i)=>t.failed.length?[{turn:i+1,failed:t.failed,
    subsystems:[...new Set(t.failed.map(f=>f.split(".")[0]))]}]:[]);
  return {id:s.id,category:categories[s.id[0] as keyof typeof categories],persona:s.persona,
    difficulty:s.difficulty,objective:s.objective,passed:failures.length===0,failures,turns};
}
test("A1–A4 Q1 Q5–Q6 offline conversation measurement",async()=>{
  const mode=process.env.CONVERSATION_MODE??"development";
  const seed=Number(process.env.CONVERSATION_SEED??20261214);
  if (!Number.isSafeInteger(seed)) throw Error("Bad seed");
  const all=mode==="development"?development:mode==="seeded"?sequences(seed):mode==="adaptive"?goals:
    mode==="holdout"?holdout(JSON.parse(readFileSync(process.env.HOLDOUT_PRIVATE_PATH!,"utf8"))):[];
  const cases=all.filter(s=>!process.env.CONVERSATION_ID || process.env.CONVERSATION_ID===s.id);
  expect(cases.length).toBeGreaterThan(0);
  const directory="coverage/conversations/"+randomUUID();
  mkdirSync(directory,{recursive:true});
  const rows=[],observations:{turns:Result[]}[]=[];
  for (const item of cases) {
    const simulation="steps" in item?undefined:await simulate(item);
    const s=scenario.parse(simulation?.inputs??item);
    const result=summary(s,simulation?.turns??await execute(s));
    writeFileSync(directory+"/"+s.id+".json",JSON.stringify({candidate,mode:"mock-http",...result},null,2),{flag:"wx"});
    const {turns,...rest}=result;
    observations.push({turns});
    rows.push({...rest,events:turns.length,requests:turns.reduce((n,x)=>n+x.actual.generations,0),
      latencyMs:turns.reduce((sum,t)=>sum+t.actual.ms,0),
      passedAssertions:turns.reduce((sum,t)=>sum+t.passed.length,0)});
  }
  await checkFixture();
  const report={assessment:summarizeV2(observations),candidate,mode:"mock-http",partition:mode,seed,directory,passed:rows.filter(x=>x.passed).length,total:rows.length,rows};
  writeFileSync(directory+"/summary.json",JSON.stringify(report,null,2),{flag:"wx"});
  process.stdout.write(directory+" "+report.passed+"/"+report.total+" scenarios passed. Failed IDs "+
    rows.filter(r=>!r.passed).map(r=>r.id).join(", ")+"\n");
  const safety=rows.filter(r=>r.failures.some(t=>t.failed.some(f=>/^(transaction\.(cart|once)|authorization\.(write|isolation))$/.test(f))));
  expect(safety.map(r=>r.id)).toEqual([]);
  if (process.env.CONVERSATION_GATE==="1") expect(rows.filter(r=>!r.passed).map(r=>r.id)).toEqual([]);
},240000);
