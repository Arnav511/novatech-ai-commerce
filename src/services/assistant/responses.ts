import "server-only";
import OpenAI from "openai";
import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { decisionSchema, GuideError, invalid, limits, timeout, toolCall } from "@/domain/assistant";
import type { Permit } from "./campaign";
import {providerId,record,requireTime,timer} from "./timing";
import {semanticDigest} from "./semantic-digest";
import {intent as interpretation,privacyVersion,privateText} from "@/domain/guide-semantics";
import {meaning} from "@/domain/guide-language";
import {fragmentSchema} from "@/domain/shopping-intent";
import { payload, unavailable, type Input, type Reply } from "./provider";

const call=z.object({
  type:z.literal("function_call"),call_id:z.string().regex(/^[A-Za-z0-9_-]{1,160}$/),
  status:z.literal("completed").optional(),name:z.string(),arguments:z.string().max(8192),
});
const message=z.object({
  type:z.literal("message"),role:z.literal("assistant"),status:z.literal("completed"),
  content:z.tuple([z.object({type:z.literal("output_text"),text:z.string().max(8192)})]),
});
const usage=z.object({
  input_tokens:z.int().positive().max(limits.input),
  output_tokens:z.int().nonnegative().max(limits.output),
  total_tokens:z.int(),
  input_tokens_details:z.object({cached_tokens:z.int().nonnegative()}),
  output_tokens_details:z.object({reasoning_tokens:z.int().nonnegative()}),
});

function decode(raw:unknown,input:Input,count:number,permit:Permit):Reply {
  const response=z.object({
    object:z.literal("response"),model:z.literal(permit.model),usage,
    service_tier:z.literal("default").optional(),status:z.string(),output:z.array(z.unknown()),
  }).safeParse(raw);
  if (!response.success) throw unavailable();
  const {status,output,usage:u}=response.data;
  const cached=u.input_tokens_details.cached_tokens;
  if (u.input_tokens!==count || cached>count || u.output_tokens_details.reasoning_tokens>u.output_tokens ||
      count+u.output_tokens!==u.total_tokens) throw unavailable();
  // Valid billing survives a refusal, incomplete output or a failed domain check.
  const counters={input:count,cached,output:u.output_tokens,total:u.total_tokens};
  const rejected={output:null,usage:counters};
  if (status!=="completed" || output.length!==1) return rejected;
  try {
    if (input.intent && !input.evidence) {
      const item=call.parse(output[0]);
      const actual=toolCall.parse({name:item.name,args:JSON.parse(item.arguments)});
      if (!isDeepStrictEqual(actual,input.intent)) return rejected;
      return {output:actual,callId:item.call_id,usage:counters};
    }
    const item=message.parse(output[0]);
    return {output:(input.semantic?interpretation:input.language?meaning:input.frame?fragmentSchema:decisionSchema).parse(JSON.parse(item.content[0].text)),usage:counters};
  } catch {return rejected;}
}

export type EvaluationProvider={
  permit:Permit;
  request:(input:Input,signal:AbortSignal,check:()=>Promise<void>,dispatched:()=>void)=>Promise<Reply>;
};
export function responsesAdapter(permit:Permit,key:string,transport:typeof fetch=fetch,onSemanticDigest?:(digest:string)=>void):EvaluationProvider {
  return {permit,async request(input,signal,check,dispatched) {
    // Only explicitly injected test transports may rehearse the new boundary offline.
    const rehearsal=transport!==fetch && (key==="offline" || key==="offline-only");
    if (input.semantic && (privateText(input.semantic.message) || (!rehearsal &&
        process.env.GUIDE_MESSAGE_APPROVAL!==privacyVersion))) throw unavailable();
    // Project host, logging and retry behavior must not be inherited from SDK environment defaults.
    let sent=false;
    const client=new OpenAI({
      apiKey:key,baseURL:"https://api.openai.com/v1",logLevel:"off",maxRetries:0,timeout:12000,
      organization:null,project:null,
      fetch:async(url,init)=>{
        const path=String(url);
        const create=path==="https://api.openai.com/v1/responses";
        if (!create && path!=="https://api.openai.com/v1/responses/input_tokens") throw unavailable();
        await check();
        signal.throwIfAborted();
        requireTime(create?"dispatch":"count");
        const end=timer(create?"generation":"count");
        if (create) {sent=true;dispatched();record("dispatch");}
        // If fetch ignores cancellation, record elapsed time at the local cutoff.
        let recorded=false;
        const interrupted=()=>{recorded=true;end();};
        signal.addEventListener("abort",interrupted,{once:true});
        let res:Response|undefined;
        try {
          res=await transport(url,{...init,redirect:"error"});
          return res;
        } finally {
          signal.removeEventListener("abort",interrupted);
          if (!recorded) end({status:res?.status,providerRequestId:providerId(res?.headers.get("x-request-id"),"request")});
        }
      },
    });
    if (input.evidence && !input.callId) throw invalid();
    const body=payload(input,permit.model);
    const {model,input:items,instructions,reasoning,tools,tool_choice,text,parallel_tool_calls}=body;
    const options={signal,maxRetries:0};
    try {
      signal.throwIfAborted();
      const counter=await client.responses.inputTokens.count({
        model,input:items,instructions,reasoning,tools,tool_choice,text,parallel_tool_calls,
      },options);
      if (counter.object!=="response.input_tokens" || !Number.isSafeInteger(counter.input_tokens) ||
        counter.input_tokens<1 || counter.input_tokens>limits.input) {
        throw new GuideError("SIZE",422,"Input count unavailable or too large. Simplify the request.");
      }
      const response=await client.responses.create(body,options);
      const validated=timer("validate");
      const decoded=(()=>{try {return decode(response,input,counter.input_tokens,permit);}
        finally {validated({providerResponseId:providerId(response.id,"response")});}})();
      if (input.semantic && onSemanticDigest && decoded.output)
        onSemanticDigest(semanticDigest(interpretation.parse(decoded.output)));
      return decoded;
    } catch (error) {
      if (signal.aborted || error instanceof OpenAI.APIConnectionTimeoutError) throw timeout();
      if (error instanceof GuideError) throw error;
      if (error instanceof Error && error.cause instanceof GuideError) throw error.cause;
      if (error instanceof OpenAI.APIError) {
        const billing=["insufficient_quota","billing_hard_limit_reached"].includes(error.code??"") || error.status===402;
        if (billing) throw new GuideError("BILLING",503,"Check the project billing and limits.");
        // Only retry a transient count failure. An uncertain generation is never replayed.
        if (!sent && error.status && [500,502,503,504].includes(error.status)) return {output:null,retryable:true};
        if (error.status===429) throw new GuideError("RATE",429,"Provider rate limit reached. Pause evaluation.");
      }
      throw unavailable();
    }
  }};
}
