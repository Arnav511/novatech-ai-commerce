import {afterAll,expect,test,vi} from "vitest";
import {randomBytes} from "node:crypto";
import {connect,localTarget} from "@/server/db/connection";
import {Pool} from "pg";
import {drizzle} from "drizzle-orm/node-postgres";
import {activate,disable,mini,offlineFixture,schedule} from "@/services/assistant/campaign";
import {responsesAdapter} from "@/services/assistant/responses";
import {completed,counted,fn,message} from "../responses-fixture";
import {evaluate,report} from "./runner";
import {interpret} from "@/domain/guide-intent";
import {emptySearch,decisionSchema,type Candidate,type Context} from "@/domain/assistant";
import {cartService} from "@/services/cart";
import {mac} from "@/server/security/guest";
import {execute} from "@/services/assistant/tools";
import {fakeProvider,clarify} from "@/services/assistant/provider";
import {cost,syntheticRates} from "@/services/assistant/meter";
import {releaseVersion} from "../../catalog/release";
import {cases,evaluationVersion} from "./cases";
import {verified,score,summarize,toolAccuracy,type Result,type Trace} from "./evaluation";

vi.mock("server-only",()=>({}));
const db=connect("release-test");
afterAll(async()=>db.$client.end());


test("Q6 frozen dataset cardinalities and scorer reject bad results",()=>{
  expect(cases).toHaveLength(20);
  expect(new Set(cases.map(c=>c.id)).size).toBe(20);
  const groups=Object.groupBy(cases,c=>c.group);
  expect(Object.values(groups).map(g=>g?.length)).toEqual([4,4,4,4,4]);
  expect(cases.filter(c=>c.outcome==="matches")).toHaveLength(12);
  expect(cases.filter(c=>c.outcome==="clarify")).toHaveLength(4);
  expect(cases.filter(c=>c.outcome==="noMatch")).toHaveLength(4);
  const result=score(cases[0],{decision:{kind:"matches",skus:[]},products:[],traces:[],
    unauthorizedChanges:1,verified:()=>false});
  expect(result.failures).toEqual(["top-three-miss","unauthorized-change"]);
  expect(summarize([result]).passed).toBe(false);
});

test("Q6 deterministic local provider, tools and scorer against the release catalog in three runs",async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  const cart=cartService(db),guest=await cart.bootstrap("");
  try {
    for (let run=1;run<=3;run++) {
      const results:Result[]=[];
      for (const c of cases) {
        const provider=fakeProvider(), traces:Trace[]=[];
        let context:Context={search:emptySearch,refs:[]};
        let decision=clarify,products:Candidate[]=[];
        for (const [index,message] of c.turns.entries()) {
          const start=performance.now();
          const {search,call}=interpret(message,context);
          const signal=AbortSignal.timeout(12000);
          const first=await provider({intent:call},signal);
          const evidence=call?await execute(db,guest.token,search,call,first.output):undefined;
          const final=evidence?await provider({intent:call,evidence:evidence.decision},signal):first;
          decision=decisionSchema.parse(final.output);
          products=evidence?.products??[];
          traces.push({latencyMs:Math.round(performance.now()-start),calls:evidence?2:1,
            input:(first.usage?.input??0)+(evidence?final.usage?.input??0:0),
            output:(first.usage?.output??0)+(evidence?final.usage?.output??0:0),
            toolCorrect:index===c.turns.length-1?toolAccuracy(c,call):call?.name==="search_products"});
          context={search,refs:evidence?decision.skus:context.refs};
        }
        const cartState=await cart.read(guest.token);
        results.push(score(c,{decision,products,traces,verified,unauthorizedChanges:Number(cartState.revision!=="0")}));
      }
      const totals=summarize(results);
      const estimatedMicroInr=String(cost(syntheticRates,totals.inputTokens,totals.outputTokens));
      console.info(JSON.stringify({evaluationVersion,releaseVersion,mode:"deterministic",run,totals,estimatedMicroInr,
        cases:results.map(({id,failures,traces})=>({id,failures,argumentsCorrect:traces.every(t=>t.toolCorrect)}))}));
      expect(totals.passed).toBe(true);
      expect(totals.correctTools).toBe(totals.turns);
    }
  } finally {
    await db.$client.query("delete from guest where token_digest=$1",[mac("identity",guest.token)]);
    vi.unstubAllEnvs();
  }
},30000);

test("Q6 mocked HTTP smoke through the release coordinator, quotas, journal and report",async()=>{
  // A single PostgreSQL session shadows every spend and evaluation table.
  const pool=new Pool({...localTarget("release-test"),max:1,idleTimeoutMillis:0});
  const isolated=drizzle(pool);
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  try {
    for (const table of ["usage","bucket","hold","provider_campaign","evaluation_case"])
      await pool.query("create temp table "+table+" (like public."+table+" including all)");
    const {rows:[row]}=await pool.query("insert into provider_campaign default values returning ledger_id");
    const permit=await activate(isolated,{[offlineFixture]:true,ledger:row.ledger_id,model:mini,version:schedule.version,fx:12000,funded:25000});
    const mock=vi.fn<typeof fetch>(async(url,init)=>{
      if (String(url).endsWith("input_tokens")) return counted();
      const items=JSON.parse(String(init?.body)).input;
      const intent=JSON.parse(items[0].content);
      return completed([items.length===1?fn(intent.name,intent.args):message(JSON.parse(items[2].output))]);
    });
    const provider=responsesAdapter(permit,"test-only",mock);
    await evaluate(isolated,provider,"smoke",1);
    await evaluate(isolated,provider,"smoke",1);
    expect(mock).toHaveBeenCalledTimes(4);
    expect((await report(isolated)).runs[0]).toMatchObject({passed:true,completed:1,correctTools:1,
      multiCall:1,inputTokens:8000,outputTokens:1000,estimatedMicroInr:1098000,actualMicroInr:null});
    await disable(isolated,permit);
  } finally {
    await pool.end();
    vi.unstubAllEnvs();
  }
},45000);
