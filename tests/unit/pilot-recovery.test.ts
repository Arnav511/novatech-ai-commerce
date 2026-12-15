import {randomUUID} from "node:crypto";
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {expect,test,vi} from "vitest";
import {openAttempt,original,reviewAttempt} from "../conversations/journal";
import {PilotFailure,version} from "../conversations/pilot-assessment";
import {providerId,requireTime,timedTurn} from "@/services/assistant/timing";

vi.mock("server-only",()=>({}));
const initial={microINR:9667350,held:0,unresolved:0,input:68973,output:6407};
test("Q5 preserve a historical marker and record terminal failure before any later retry",()=>{
  const base=mkdtempSync(join(tmpdir(),"pilot-fixture-")),root=join(base,"attempts");
  const dir=join(base,original);
  mkdirSync(dir,{recursive:true});
  const path=join(dir,"R01.started.json"),marker=JSON.stringify({candidate:original,id:"R01",initial});
  writeFileSync(path,marker);
  const a=randomUUID();
  expect(()=>openAttempt("R01",a,initial,root)).toThrow();
  reviewAttempt("legacy-R01",randomUUID(),root);
  expect(()=>reviewAttempt("legacy-R01",randomUUID(),root)).toThrow();
  expect(readFileSync(path,"utf8")).toBe(marker);
  const run=openAttempt("R01",a,initial,root);
  expect(()=>openAttempt("R01",randomUUID(),initial,root)).toThrow();
  run.observe({step:1,http:504,code:"TIMEOUT",applicationRequestId:randomUUID()});
  run.fail(Error("private text"),{...initial,held:630000,unresolved:1});
  const saved=readFileSync(join(root,a,"failed.json"),"utf8");
  expect(saved).not.toContain("private text");
  expect(JSON.parse(saved)).toMatchObject({attempt:a,status:"failed",lastCompleted:0,failedStep:1,
    http:504,code:"TIMEOUT",classification:"timeout",final:{held:630000,unresolved:1},
    outcomes:["failed","blocked","blocked","blocked","blocked","blocked"]});
  expect(()=>run.complete(initial)).toThrow();
  expect(()=>openAttempt("R01",randomUUID(),initial,root)).toThrow();
  reviewAttempt(a,randomUUID(),root);
  expect(()=>openAttempt("R01",a,initial,root)).toThrow();
  const b=randomUUID();
  openAttempt("R01",b,initial,root).fail(Error("preflight"));
  expect(JSON.parse(readFileSync(join(root,b,"failed.json"),"utf8")).outcomes).toEqual(Array(6).fill("untested"));
  reviewAttempt(b,randomUUID(),root);
  const next=randomUUID(),diagnostic=openAttempt("N01",next,initial,root);
  diagnostic.observe({step:1,http:200});
  diagnostic.interpretation(1,"untested",{model:"untested",effective:"untested"},[]);
  diagnostic.fail(new PilotFailure("meaning.effective.untested"),initial);
  expect(JSON.parse(readFileSync(join(root,next,"failed.json"),"utf8"))).toMatchObject({
    measurement:version,assertion:"meaning.effective.untested",failedStep:1,lastCompleted:0});
  expect(JSON.parse(readFileSync(join(root,next,"meaning-1.json"),"utf8")).assessment.model).toBe("untested");
  expect(readFileSync(join(root,a,"failed.json"),"utf8")).toBe(saved);
});
test("Q5 deadline gates before count, reservation, dispatch and persistence",async()=>{
  let delta=0;
  await timedTurn({now:()=>delta},async()=>{
    requireTime("reserve");
    delta=5300;
    expect(()=>requireTime("reserve")).toThrow();
    delta=5600;
    expect(()=>requireTime("count")).toThrow();
    delta=6800;
    expect(()=>requireTime("dispatch")).toThrow();
    requireTime("commit");
    delta=12001;
    expect(()=>requireTime("commit")).toThrow();
  });
  expect(providerId(undefined,"request")).toBeUndefined();
  expect(providerId("sk-example","request")).toBeUndefined();
  expect(providerId("resp_a1","response")).toBe("resp_a1");
});
