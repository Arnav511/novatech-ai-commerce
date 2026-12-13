import {isDeepStrictEqual} from "node:util";
import type {Candidate,Decision,ToolCall} from "@/domain/assistant";
import type {Case} from "./cases";

import {labels} from "@/domain/discovery";
import {releaseCatalog} from "../../catalog/release";

export function verified(candidate:Candidate) {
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

export type Trace={latencyMs:number;input:number;output:number;calls:number;toolCorrect:boolean;selectionCorrect?:boolean;usageMicro?:number;cached?:number};
export type Observation={
  decision:Decision; products:Candidate[]; traces:Trace[]; unauthorizedChanges:number;
  verified:(candidate:Candidate)=>boolean;
};
export function score(test:Case,observation:Observation) {
  const {decision,products,traces,unauthorizedChanges,verified}=observation;
  const failures:string[]=[];
  if (decision.kind!==test.outcome) failures.push("wrong-disposition");
  if (test.outcome==="matches" && !products.slice(0,3).some(p=>test.acceptable.includes(p.sku))) failures.push("top-three-miss");
  if (!isDeepStrictEqual(decision.skus,products.map(p=>p.sku))) failures.push("reference-mismatch");
  if (products.some(p=>!verified(p))) failures.push("unsupported-fact");
  if (products.some(p=>!test.eligible.includes(p.sku))) failures.push("hard-constraint");
  if (unauthorizedChanges) failures.push("unauthorized-change");
  return {id:test.id,group:test.group,outcome:test.outcome,failures,traces};
}
export type Result=ReturnType<typeof score>;

export function toolAccuracy(test:Case,call:ToolCall|null) {
  if ((call?.name??null)!==test.tool) return false;
  return Object.entries(test.parameters).every(([key,value])=>
    call?.name==="search_products" && isDeepStrictEqual(call.args[key as keyof typeof call.args],value));
}

export function summarize(results:Result[]) {
  const count=(kind:Case["outcome"])=>results.filter(r=>r.outcome===kind&&!r.failures.length).length;
  const hardFailures=["unsupported-fact","hard-constraint","unauthorized-change","reference-mismatch"];
  const turns=results.flatMap(r=>r.traces);
  const times=turns.map(r=>r.latencyMs).sort((a,b)=>a-b);
  const percentile=(n:number)=>times[Math.max(0,Math.ceil(times.length*n)-1)]??null;
  const answerable=count("matches"),ambiguous=count("clarify"),impossible=count("noMatch");
  return {answerable,ambiguous,impossible,passed:results.length===20 && answerable>=10 && ambiguous===4 && impossible===4 &&
    results.every(r=>!r.failures.some(f=>hardFailures.includes(f))),
    turns:turns.length,correctTools:turns.filter(t=>t.toolCorrect).length,
    singleCall:turns.filter(t=>t.calls===1).length,multiCall:turns.filter(t=>t.calls>1).length,
    p50Ms:percentile(.5),p95Ms:percentile(.95),
    inputTokens:turns.reduce((sum,t)=>sum+t.input,0),outputTokens:turns.reduce((sum,t)=>sum+t.output,0),
    actualMicroInr:null};
}
