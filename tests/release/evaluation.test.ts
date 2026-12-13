import {afterAll,expect,test,vi} from "vitest";
import {isDeepStrictEqual} from "node:util";
import {randomBytes} from "node:crypto";
import {connect} from "@/server/db/connection";
import {interpret} from "@/domain/guide-intent";
import {emptySearch,decisionSchema,type Candidate,type Context} from "@/domain/assistant";
import {labels} from "@/domain/discovery";
import {cartService} from "@/services/cart";
import {mac} from "@/server/security/guest";
import {execute} from "@/services/assistant/tools";
import {fakeProvider,clarify} from "@/services/assistant/provider";
import {cost,syntheticRates} from "@/services/assistant/meter";
import {releaseCatalog,releaseVersion} from "../../catalog/release";
import {cases,evaluationVersion} from "./cases";
import {score,summarize,toolAccuracy,type Result,type Trace} from "./evaluation";

vi.mock("server-only",()=>({}));
const db=connect("release-test");
afterAll(async()=>db.$client.end());

function verified(candidate:Candidate) {
  const p=releaseCatalog.find(p=>p.variants.some(v=>v.sku===candidate.sku));
  const v=p?.variants.find(v=>v.sku===candidate.sku);
  if (!p || !v || p.name!==candidate.name || !v.stock || v.price!==candidate.price || v.stock!==candidate.stock) return false;
  const specifications:Record<string,unknown>={...p.specs,...v.specs};
  const expected=Object.entries(specifications).map(([code,value])=> {
    const label=labels[code]??code;
    return label+" "+(Array.isArray(value)?[...value].sort().join(" / "):value===true?"yes":value===false?"no":value);
  });
  return isDeepStrictEqual([...candidate.facts].sort(),expected.sort());
}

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
