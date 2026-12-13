import {mini} from "@/services/assistant/campaign";

export function counted(input_tokens=4000) {
  return Response.json({object:"response.input_tokens",input_tokens});
}
export const counters={input_tokens:4000,output_tokens:500,total_tokens:4500,
  input_tokens_details:{cached_tokens:1000},output_tokens_details:{reasoning_tokens:10}};
export function completed(output:unknown[],fields:Record<string,unknown>={}) {
  return Response.json({object:"response",model:mini,status:"completed",service_tier:"default",output,usage:counters,...fields});
}
export function message(decision:unknown) {
  return {type:"message",role:"assistant",status:"completed",content:[{type:"output_text",text:JSON.stringify(decision)}]};
}
export function fn(name:string,args:unknown) {
  return {type:"function_call",name,call_id:"call_1",arguments:JSON.stringify(args),status:"completed"};
}
