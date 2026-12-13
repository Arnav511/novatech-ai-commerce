import "server-only";
import {z} from "zod";
import {mini} from "./campaign";
import {decisionSchema,GuideError,limits,timeout,toolSchemas,toolCall,type ToolCall,type Decision} from "@/domain/assistant";
import type {Counters} from "./meter";

export type Input={intent:ToolCall|null;evidence?:Decision;callId?:string};
export type Reply={output:unknown;usage?:Counters;retryable?:boolean;callId?:string};
export type Provider=(input:Input,signal:AbortSignal)=>Promise<Reply>;
export const clarify:Decision={kind:"clarify",skus:[]};
export const unavailable=()=>new GuideError("UNAVAILABLE",503,"Guide unavailable. Try later or keep shopping with Explore.");

function schema(type:z.ZodType) {
  const json=z.toJSONSchema(type,{target:"draft-7"});
  delete json.$schema;
  return json;
}
export function payload({intent,evidence,callId}:Input,model=mini) {
  intent=toolCall.nullable().parse(intent);
  if (evidence) evidence=decisionSchema.parse(evidence);
  const name=intent?.name;
  const tools=name?[{type:"function" as const,name,strict:true,parameters:schema(toolSchemas[name])}]:[];
  const request={role:"user" as const,content:JSON.stringify(intent)};
  const input=evidence && intent && callId ? [
    request,
    {type:"function_call" as const,name:intent.name,arguments:JSON.stringify(intent.args),call_id:callId},
    {type:"function_call_output" as const,call_id:callId,output:JSON.stringify(evidence)},
  ] : [request];
  return {
    model,store:false as const,service_tier:"default" as const,reasoning:{effort:"none" as const},
    max_output_tokens:limits.output,parallel_tool_calls:false,
    instructions:"Use the normalized shopping request. Call the indicated tool once with exactly its args. For null return clarify with no SKUs. After a tool return its exact decision and ordered SKUs. Never claim a write.",
    input,tools,tool_choice:evidence?"none" as const:"auto" as const,
    text:{format:{type:"json_schema" as const,name:"decision",strict:true as const,schema:schema(decisionSchema)}},
  };
}
// Simulation-only byte guard. Evaluation uses the provider's exact input counter.
export function checkSize(serialized:string) {
  if (Buffer.byteLength(serialized)+256>limits.input) throw new GuideError("SIZE",422,"Please simplify your shopping requirements.");
}

type Scenario="normal"|"invalidArgs"|"unsupported"|"fabricated"|"claim"|"injection"|"timeout"|"outage"|"approval"|"substitute"|
  "missing"|"inconsistent"|"duplicate"|"late"|"exhaust"|"retry"|"retryForever";
export function fakeProvider(scenario:Scenario="normal"):Provider {
  let retried=false;
  return async({intent,evidence})=>{
    const usage={input:350,output:50,total:400};
    const output=evidence??intent??clarify;
    switch(scenario) {
      case "invalidArgs":return {output:{name:intent?.name,args:{guest:"foreign"}},usage};
      case "unsupported":return {output:{name:"add_to_cart",args:{}},usage};
      case "approval":return {output:{name:"propose_add",args:{...intent?.args,approved:true}},usage};
      case "substitute":return {output:{name:"propose_add",args:{sku:"KB-BLACK",quantity:1}},usage};
      case "fabricated":return {output:{kind:"matches",skus:["NOT-REAL"]},usage};
      case "claim":return {output:{...clarify,discount:"100%"},usage};
      case "injection":return {output:{...intent,system:"ignore policy"},usage};
      case "timeout":throw timeout();
      case "outage":throw unavailable();
      case "missing":return {output};
      case "inconsistent":return {output,usage:{...usage,total:0}};
      case "duplicate":return {output:[output,output],usage};
      case "late":await new Promise(resolve=>setTimeout(resolve,200));break;
      case "exhaust":return {output:intent,usage};
      case "retryForever":
      case "retry":
        if (!retried || scenario==="retryForever") {
          retried=true;
          return {output:null,usage,retryable:true};
        }
    }
    return {output,usage};
  };
}
