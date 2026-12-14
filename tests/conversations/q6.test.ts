import {randomBytes,randomUUID} from "node:crypto";
import {mkdirSync,writeFileSync} from "node:fs";
import {afterAll,beforeAll,expect,test,vi} from "vitest";
import {cases,evaluationVersion} from "../release/cases";
import {score,summarize,toolAccuracy,verified,type Result,type Trace} from "../release/evaluation";
import {candidate} from "./contract";
import {start,close,withShopper} from "./offline";

vi.mock("server-only",()=>({}));
beforeAll(async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  await start();
});
afterAll(async()=>{await close();vi.unstubAllEnvs();});

// Separate candidate rehearsal through the browser-session coordinator, including
// fragment/meaning routing. No historical campaign runner, paid transport or key.
test("Q6 corrected route preserves frozen dispositions, tool arguments and cart isolation",async()=>{
  const results:Result[]=[];
  for (const c of cases) {
    await withShopper(async (_,say)=>{
      const traces:Trace[]=[];
      for (const [i,message] of c.turns.entries()) {
        const o=await say(message);
        const answer=o.reply;
        if (!answer || answer.kind==="added" || answer.kind==="canceled" || answer.kind==="proposal" ||
            answer.mutation || answer.proposal || o.cart.revision!=="0" || o.receipts || o.grant)
          throw Error("Non-read outcome "+c.id);
        expect(answer.products.every(verified)).toBe(true);
        const final=i===c.turns.length-1;
        const toolCorrect=final?toolAccuracy(c,o.search?{name:"search_products",args:o.search}:null):!!o.search;
        traces.push({calls:o.generations,latencyMs:o.ms,input:0,output:0,toolCorrect});
        if (!o.decision || o.decision.kind!==answer.kind) throw Error("Missing decision "+c.id);
        if (final) results.push(score(c,{decision:o.decision,
          products:answer.products,traces,verified,unauthorizedChanges:o.receipts}));
      }
    });
  }
  const report=summarize(results);
  const directory="coverage/conversations/"+randomUUID();
  mkdirSync(directory,{recursive:true});
  writeFileSync(directory+"/q6-mock.json",JSON.stringify({candidate,evaluationVersion,mode:"mock-http",
    metering:"not measured",results,report},null,2),{flag:"wx"});
  process.stdout.write(directory+" "+JSON.stringify(report)+"\n");
  expect(results.filter(r=>r.failures.length)).toEqual([]);
  expect(report.correctTools).toBe(report.turns);
  expect(report.passed).toBe(true);
},90000);
