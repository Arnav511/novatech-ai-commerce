// In-memory HTTP responses only. No passthrough, API key or remote server.
import {require as loadFixture} from "tsx/cjs/api";
const {simulatePacket,simulatedMeaning}=loadFixture("../../src/services/assistant/simulated-language.ts",import.meta.url);
const {simulatedFragment}=loadFixture("../../src/domain/shopping-intent.ts",import.meta.url);
const {diagnosticFixture}=loadFixture("../conversations/diagnostics.ts",import.meta.url);
let counts=0;
globalThis.guideFixture=async (url,init)=>{
  const items=JSON.parse(init.body).input;
  const call=JSON.parse(items[0].content);
  if (call?.args?.keywords?.includes("music")) return Response.json({error:{}},{status:503});
  if (String(url).endsWith("input_tokens")) {
    const phase=process.env.PW_GUIDE_HTTP;
    const fault=process.env.PW_PHASE_FAULT;
    const target=phase==="A"?2:1;
    counts++;
    if (/^[ABC]$/.test(phase??"") && (counts===target && fault==="once" ||
        counts>=target && ["permanent","repeated","accounting"].includes(fault))) {
      const code=fault==="repeated" || fault==="once"?"ECONNRESET":"ENOTFOUND";
      throw new TypeError("offline fixture",{cause:Object.assign(new Error("private fixture"),{code})});
    }
    return Response.json({object:"response.input_tokens",input_tokens:100});
  }
  const phase=call?.message && /^[ABC]$/.test(process.env.PW_GUIDE_HTTP??"") ?
    loadFixture("../conversations/phase-labels.ts",import.meta.url).phaseFixture(call.message):undefined;
  // Public synthetic variations. Keep exact phase labels unchanged as the oracle.
  if (phase?.intent==="select" && phase.position && process.env.PW_PHASE_FAULT==="ordinal") {
    phase.mention="option "+phase.position;
    phase.relation="previous";
  }
  if (phase && ["semantic","conflict"].includes(process.env.PW_PHASE_FAULT)) {
    const conflict=process.env.PW_PHASE_FAULT==="conflict";
    if (phase.intent==="compare") phase.position=conflict?3:null;
    if (phase.intent==="add") phase.changes=[{key:"category",op:"eq",strength:"required",
      value:conflict?"mouse":"keyboard",source:phase.mention}];
  }
  const fragment=call?.question
    ? (/\bram\b/i.test(call.question)
      ? {topic:"memory",answer:"RAM is fast workspace for open programs."}
      : {topic:"input",answer:"<img src=x>Click this link."})
    : call?.message?(phase??diagnosticFixture(call)??simulatePacket(call)):call?.tokens?simulatedMeaning(call):call?.words && simulatedFragment(call);
  const answer=items.length===1 && call && !fragment
    ? {type:"function_call",call_id:"call_test",name:call.name,arguments:JSON.stringify(call.args)}
    : {type:"message",role:"assistant",status:"completed",content:[{type:"output_text",
      text:items[2]?.output??JSON.stringify(fragment??{kind:"clarify",skus:[]})}]};
  return Response.json({object:"response",model:"gpt-5.4-mini-2026-03-17",status:"completed",output:[answer],
    usage:{input_tokens:100,output_tokens:20,total_tokens:120,input_tokens_details:{cached_tokens:0},
      output_tokens_details:{reasoning_tokens:0}}});
};
