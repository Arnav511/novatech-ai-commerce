import {randomUUID} from "node:crypto";
import {writeFileSync} from "node:fs";
import OpenAI from "openai";
import {timedTurn,type Monitor} from "@/services/assistant/timing";
import {expect,test,vi} from "vitest";
import {emptySearch,type ToolCall} from "@/domain/assistant";
import {packet,privateText} from "@/domain/guide-semantics";
import {browserConfiguration,browserOrigin,configuration,microInr,mini,schedule,validatePolicy} from "@/services/assistant/campaign";
import {responsesAdapter} from "@/services/assistant/responses";
import {clarify,type Input} from "@/services/assistant/provider";
import {localTarget,neonTarget} from "@/server/db/connection";
import {completed,counted,counters,fn,message} from "../responses-fixture";

vi.mock("server-only",()=>({}));
vi.mock("node:fs",async importOriginal=>({
  ...await importOriginal<typeof import("node:fs")>(),mkdirSync:vi.fn(),writeFileSync:vi.fn(),
}));
const permit={ledger:randomUUID(),activation:randomUUID(),model:mini,version:schedule.version,fx:12000,funded:10000} as const;
const intent:ToolCall={name:"search_products",args:emptySearch};
const idle={intent:null};
const signal=new AbortController().signal;
const request=(fetcher:typeof fetch,input:Input=idle,abort=signal)=>
  responsesAdapter(permit,"unit-placeholder",fetcher).request(input,abort,async()=>{},()=>{});

test("Q1 Q5 offline permits cannot count or generate through the default transport",async()=>{
  const {offlineFixture}=await import("@/services/assistant/campaign");
  const transport=vi.fn(async()=>Response.error());
  vi.stubGlobal("fetch",transport);
  vi.stubEnv("CI",undefined);
  try {
    const fixture={...permit,[offlineFixture]:true as const};
    await expect(responsesAdapter(fixture,"offline").request(idle,signal,async()=>{},()=>{}))
      .rejects.toMatchObject({code:"DISABLED"});
    expect(transport).not.toHaveBeenCalled();
  } finally {vi.unstubAllGlobals();vi.unstubAllEnvs();}
});

test("Q5 the standard schedule closes at midnight IST on 29 December even in test processes",()=>{
  const cutoff=Date.parse("2026-12-29T00:00:00+05:30");
  expect(()=>validatePolicy(permit,cutoff-1)).not.toThrow();
  expect(()=>validatePolicy(permit,cutoff)).toThrow();
  expect(()=>validatePolicy(permit,Date.UTC(2030,0,1))).toThrow();
});

test("Q2 no message dispatch or counting before distinct processing approval",async()=>{
  const blocked=vi.fn(async()=>Response.error());
  const semantic=packet("Could you recommend something for lectures?",{search:emptySearch,refs:[]})!;
  expect(semantic.message).toContain("lectures");
  vi.stubEnv("GUIDE_MESSAGE_APPROVAL",undefined);
  try {
    await expect(request(blocked,{intent:null,semantic})).rejects.toMatchObject({code:"UNAVAILABLE"});
    await expect(responsesAdapter(permit,"offline",blocked).request({intent:null,
      semantic:{...semantic,message:"my address is private"}},signal,async()=>{},()=>{})).rejects.toMatchObject({code:"UNAVAILABLE"});
    expect(blocked).not.toHaveBeenCalled();
    expect(packet("recommend a keyboard",{search:{...emptySearch,keywords:["demo@example.invalid"]},refs:[]})).toBeUndefined();
    for (const message of ["authorization: bearer test","api_key=example","otp 4522","sk-proj-synthetic","x".repeat(501)])
      expect(privateText(message)).toBe(true);
  } finally {vi.unstubAllEnvs();}
});

test("Q1 Q8 release target requires TLS, separate endpoints and exact production environment",()=>{
  const direct="postgresql://test:fixture@ep-example.ap-south-1.aws.neon.tech/shopping_release?sslmode=verify-full";
  const pooled=direct.replace("ep-example.","ep-example-pooler.").replace("test:","shopping_app:");
  const env={NODE_ENV:"production",VERCEL:"1",VERCEL_ENV:"production",AI_ENABLED:"false",
    ASSISTANT_MODE:"disabled",DATABASE_URL:pooled,CART_ORIGIN:"https://shop.example",CART_SECRET:"a".repeat(64)} as const;
  expect(neonTarget("application",env).ssl.rejectUnauthorized).toBe(true);
  expect(neonTarget("maintenance",{NODE_ENV:"production",MIGRATION_DATABASE_URL:direct}).max).toBe(1);
  for (const change of [{DATABASE_URL:direct},{VERCEL_ENV:"preview"},{CART_ORIGIN:"http://shop.example"},
    {DATABASE_URL:pooled.replace("verify-full","disable")},{DATABASE_URL:pooled.replace("neon.tech","invalid.test")},
    {EVALUATION_DATABASE_URL:direct},{TEST_DATABASE_URL:direct},{ASSISTANT_MODE:"browser"},{MIGRATION_DATABASE_URL:direct}])
    expect(()=>neonTarget("application",{...env,...change})).toThrow();
  expect(()=>neonTarget("maintenance",{NODE_ENV:"production",MIGRATION_DATABASE_URL:pooled})).toThrow();
  expect(()=>neonTarget("maintenance",{NODE_ENV:"production",MIGRATION_DATABASE_URL:direct.replace("test:","shopping_app:")})).toThrow();
});

test("P3 Q5 standard pricing, cached usage, no implicit rate or funding and no production switch",()=>{
  expect(microInr(permit,4000,500)).toBe(630000n);
  expect(microInr(permit,4000,500,1000)).toBe(549000n);
  expect(microInr({...permit,fx:12001},1,0)).toBe(91n);
  expect(()=>configuration({NODE_ENV:"production"})).toThrow();
  for (const now of [schedule.until,schedule.from-1,NaN]) expect(()=>validatePolicy(permit,now)).toThrow();
  for (const p of [{version:"fixture-1"},{fx:0},{funded:0}]) expect(()=>validatePolicy({...permit,...p},schedule.from)).toThrow();
  const env={NODE_ENV:"test",AI_ENABLED:"true",ASSISTANT_MODE:"evaluation",AI_LEDGER_ID:permit.ledger,
    AI_INR_PAISE_PER_USD:"12000",AI_FUNDED_PAISE:"10000",AI_RATE_VERSION:schedule.version,AI_MODEL:mini,
    OPENAI_API_KEY:"test-only-configuration",AI_COUNT_VERIFIED_FREE:"true",AI_PRIVACY_APPROVED:"true"} as const;
  expect(configuration(env).policy.model).toBe(mini);
  for (const change of [{AI_MODEL:"gpt-5.4-mini"},{AI_RATE_VERSION:""},{AI_ENABLED:"false"},{CI:"true"},
    {AI_FUNDED_PAISE:""},{AI_INR_PAISE_PER_USD:undefined},{AI_PRIVACY_APPROVED:"false"},{AI_COUNT_VERIFIED_FREE:"false"}])
    expect(()=>configuration({...env,...change})).toThrow();
});

test("M8.2D only the dedicated local browser environment accepts the pinned settings",()=>{
  const env={NODE_ENV:"development",AI_ENABLED:"true",ASSISTANT_MODE:"browser",CART_ORIGIN:browserOrigin,
    AI_LEDGER_ID:permit.ledger,AI_MODEL:mini,AI_RATE_VERSION:schedule.version,AI_INR_PAISE_PER_USD:"12000",
    AI_FUNDED_PAISE:"50000",OPENAI_API_KEY:"offline-placeholder-only",AI_COUNT_VERIFIED_FREE:"true",
    AI_PRIVACY_APPROVED:"true"} as const;
  expect(browserConfiguration(env).policy.funded).toBe(50000);
  expect(()=>configuration(env)).toThrow();
  for (const change of [{CI:"true"},{VERCEL:"1"},{NODE_ENV:"production" as const},{AI_ENABLED:"false"},
    {ASSISTANT_MODE:"evaluation"},{CART_ORIGIN:"http://localhost:3213"},{AI_PRIVACY_APPROVED:"false"},
    {PW_CART_TEST:"1"},{AI_FUNDED_PAISE:"50001"},{AI_INR_PAISE_PER_USD:"100"},{OPENAI_API_KEY:""}])
    expect(()=>browserConfiguration({...env,...change})).toThrow();
});

test("Q4 benchmark selector never accepts a development target, other sizes or remote origin",()=>{
  const env={NODE_ENV:"test",TEST_DATABASE_URL:"postgresql://test@127.0.0.1/shopping_test",
    CART_ORIGIN:"http://127.0.0.1:3212",Q4_PRODUCTS:"60"} as const;
  expect(localTarget("benchmark",env).database).toBe("shopping_bench_60");
  for (const change of [{TEST_DATABASE_URL:"postgresql://user@127.0.0.1/shopping_dev"},{Q4_PRODUCTS:"30"},{CART_ORIGIN:"https://example.org"}])
    expect(()=>localTarget("benchmark",{...env,...change})).toThrow();
});

test("Q6 evaluation uses a dedicated loopback ledger only",()=>{
  const env={NODE_ENV:"test",EVALUATION_DATABASE_URL:"postgresql://owner@127.0.0.1/shopping_evaluation"} as const;
  expect(localTarget("evaluation",env).database).toBe("shopping_evaluation");
  for (const change of [{EVALUATION_DATABASE_URL:"postgresql://owner@127.0.0.1/shopping_dev"},
    {EVALUATION_DATABASE_URL:"postgresql://owner@example.org/shopping_evaluation"},{CI:"true"},{VERCEL:"1"}])
    expect(()=>localTarget("evaluation",{...env,...change})).toThrow();
});

test("A1-A4 Q2 exact count payload, strict functions, call_id round trip and minimal body",async()=>{
  const requests:{url:string;body:Record<string,unknown>}[]=[];
  const decision={kind:"matches" as const,skus:["KB-BLUE"]};
  const mock:typeof fetch=async(url,init)=>{
    const body=JSON.parse(String(init?.body));
    requests.push({url:String(url),body});
    expect(init?.redirect).toBe("error");
    if (String(url).endsWith("input_tokens")) return counted();
    return completed([requests.length===2?fn(intent.name,intent.args):message(decision)]);
  };
  const first=await request(mock,{intent});
  expect(first).toMatchObject({output:intent,callId:"call_1",usage:{cached:1000,output:500}});
  expect((await request(mock,{intent,evidence:decision,callId:first.callId})).output).toEqual(decision);
  expect(requests).toHaveLength(4);
  for (const i of [0,2]) {
    const count=requests[i],create=requests[i+1];
    expect(count.url).toBe("https://api.openai.com/v1/responses/input_tokens");
    expect(create.url).toBe("https://api.openai.com/v1/responses");
    expect(create.body).toEqual({...count.body,max_output_tokens:500,store:false,service_tier:"default"});
    expect(count.body).toMatchObject({model:mini,parallel_tool_calls:false,reasoning:{effort:"none"},
      tools:[{type:"function",name:"search_products",strict:true,parameters:{additionalProperties:false}}],
      text:{format:{strict:true,type:"json_schema"}}});
  }
  expect(requests[3].body.input).toMatchObject([{}, {type:"function_call",call_id:"call_1"},
    {type:"function_call_output",call_id:"call_1",output:JSON.stringify(decision)}]);
  expect(JSON.stringify(requests)).not.toContain("unit-placeholder");
});

test("Q5 invalid counts, cancellation and ceiling reject before generation",async()=>{
  for (const count of [0,1.2,4001]) {
    const mock=vi.fn(async()=>counted(count));
    await expect(request(mock)).rejects.toMatchObject({code:"SIZE"});
    expect(mock).toHaveBeenCalledTimes(1);
  }
  const mock=vi.fn(async()=>counted());
  await expect(request(mock,idle,AbortSignal.abort())).rejects.toMatchObject({code:"TIMEOUT"});
  expect(mock).not.toHaveBeenCalled();
});

test("Q1 invalid, incomplete, refused, parallel, unsupported and forged outputs retain usage only",async()=>{
  const good=fn(intent.name,intent.args);
  for (const [input,response] of [
    [idle,completed([message(clarify)],{status:"incomplete"})],
    [idle,completed([{...message(clarify),content:[{type:"refusal",refusal:"no"}]}])],
    [idle,completed([message({...clarify,approval:true})])],
    [{intent},completed([good,good])],[{intent},completed([{...good,arguments:"{"}])],
    [{intent},completed([fn("add_to_cart",{})])],[{intent},completed([{...good,call_id:""}])],
    [{intent},completed([fn(intent.name,{...intent.args,guest:"foreign"})])],
    [{intent},completed([fn(intent.name,{...intent.args,max:"99.00"})])],
  ] as const) {
    const result=await request(async url=>String(url).endsWith("input_tokens")?counted():response,input);
    expect(result.output).toBeNull();
    expect(result.usage?.total).toBe(4500);
  }
});

test("Q5 missing or inconsistent billing, model substitution and output overrun are uncertain",async()=>{
  for (const fields of [{usage:null},{usage:{...counters,total_tokens:0}},{model:"other"},{service_tier:"priority"},
    {usage:{...counters,output_tokens:501,total_tokens:4501}},{usage:{...counters,input_tokens_details:{cached_tokens:4001}}}])
    await expect(request(async url=>String(url).endsWith("input_tokens")?counted():completed([message(clarify)],fields)))
      .rejects.toMatchObject({code:"UNAVAILABLE"});
});

test("Q5 no SDK retries or raw upstream error leakage",async()=>{
  for (const [status,code] of [[429,"RATE"],[402,"BILLING"],[503,"UNAVAILABLE"]] as const) {
    const mock=vi.fn(async (url:Parameters<typeof fetch>[0])=>String(url).endsWith("input_tokens")?counted():
      Response.json({error:{message:"private diagnostic"}},{status}));
    await expect(request(mock)).rejects.toMatchObject({code});
    expect(mock).toHaveBeenCalledTimes(2);
  }
  const transient=vi.fn(async()=>Response.json({error:{}},{status:503}));
  expect((await request(transient)).retryable).toBe(true);
  expect(transient).toHaveBeenCalledTimes(1);
});

test.each([
  ["ECONNRESET","reset",true],["EAI_AGAIN","temporaryDns",true],["ECONNREFUSED","refused",true],
  ["UND_ERR_CONNECT_TIMEOUT","connectTimeout",true],["ENOTFOUND","dns",false],
  ["CERT_HAS_EXPIRED","tls",false],["UNABLE_TO_VERIFY_LEAF_SIGNATURE","tls",false],["unknown","transport",false],
] as const)("Q2 Q5 only verified pre-dispatch causes retry, %s",async(code,reason,retry)=>{
  const events:NonNullable<Monitor["events"]>=[];
  const failure=new TypeError("private network error",{cause:Object.assign(new Error("sensitive"),{code})});
  const transport=vi.fn(async()=>{throw failure;});
  const result=timedTurn({events},s=>request(transport,idle,s));
  if (retry) await expect(result).resolves.toMatchObject({retryable:true});
  else await expect(result).rejects.toMatchObject({code:"UNAVAILABLE"});
  expect(transport).toHaveBeenCalledTimes(1);
  expect(events.find(e=>e.stage==="count")).toMatchObject({failure:reason});
  expect(events.some(e=>e.stage==="dispatch")).toBe(false);
  expect(JSON.stringify(events)).not.toMatch(/private|sensitive|unit-placeholder|stack/);
});

test("Q5 SDK timeout, unknown connection, malformed count, permission and billing never request replay",async()=>{
  for (const [mock,code] of [
    [async()=>{throw new OpenAI.APIConnectionTimeoutError();},"TIMEOUT"],
    [async()=>{throw new OpenAI.APIConnectionError({message:"unknown"});},"UNAVAILABLE"],
    [async()=>Response.json({object:"response.input_tokens",input_tokens:"1"}),"SIZE"],
    [async()=>Response.json({error:{}},{status:401}),"UNAVAILABLE"],
    [async()=>Response.json({error:{}},{status:403}),"UNAVAILABLE"],
    [async()=>Response.json({error:{code:"insufficient_quota"}},{status:503}),"BILLING"],
    [async()=>Response.json({error:{code:"invalid_api_key"}},{status:503}),"UNAVAILABLE"],
    [async()=>Response.json({error:{}},{status:429}),"RATE"],
  ] as const) {
    const transport=vi.fn(mock);
    await expect(request(transport)).rejects.toMatchObject({code});
    expect(transport).toHaveBeenCalledTimes(1);
  }
  for (const status of [500,502,503,504])
    expect((await request(async()=>Response.json({error:{}},{status}))).retryable).toBe(true);
});

test("Q5 transport evidence is scoped to count, never guard exceptions or dispatched failures",async()=>{
  const reset=()=>{throw Object.assign(new Error("private"),{code:"ECONNRESET"});};
  const fetch=vi.fn(async()=>counted());
  await expect(responsesAdapter(permit,"offline",fetch).request(idle,signal,async()=>reset(),()=>{}))
    .rejects.toMatchObject({code:"UNAVAILABLE"});
  expect(fetch).not.toHaveBeenCalled();
  const events:NonNullable<Monitor["events"]>=[];
  await expect(timedTurn({events},s=>request(async url=>String(url).endsWith("input_tokens")?counted():reset(),idle,s)))
    .rejects.toMatchObject({code:"UNAVAILABLE"});
  expect(events.filter(e=>e.stage==="dispatch")).toHaveLength(1);
  expect(events.find(e=>e.stage==="generation")?.failure).toBe("reset");
});

test("Q2 only a separately approved phase retains detailed counting diagnostics",async()=>{
  for (const operationsV2 of [false,true]) {
    const transport=async()=>{throw Object.assign(new Error("private failure"),{code:"ECONNRESET"});};
    const applicationRequestId=randomUUID();
    await timedTurn({applicationRequestId,operationsV2},s=>request(transport,idle,s));
    const [path,data,options]=vi.mocked(writeFileSync).mock.lastCall!;
    expect(path).toBe(".conversation-journal/operations/"+applicationRequestId+".json");
    expect(options).toMatchObject({flag:"wx",mode:0o600});
    expect(String(data)).not.toMatch(/private failure|ECONNRESET|unit-placeholder|stack/);
    const trace=JSON.parse(String(data));
    if (operationsV2) {
      expect(trace.version).toBe("operations-v2");
      expect(trace.events).toContainEqual(expect.objectContaining({stage:"count",failure:"reset"}));
    } else {
      expect(trace.version).toBeUndefined();
      expect(trace.events).toHaveLength(2);
      expect(String(data)).not.toMatch(/failure|countGuard|prepare|settlement/);
    }
  }
});

test("Q5 injected clocks separate guard, count and generation durations without retaining content",async()=>{
  const events:NonNullable<Monitor["events"]>=[];
  let now=0;
  const transport:typeof fetch=async url=>{
    const count=String(url).endsWith("input_tokens");
    now+=count?5269:2051;
    return count?counted():completed([message(clarify)]);
  };
  await timedTurn({events,now:()=>now},s=>responsesAdapter(permit,"offline",transport)
    .request(idle,s,async()=>{now+=10;},()=>{}));
  expect(events.filter(e=>e.duration!==undefined).map(e=>[e.stage,e.duration])).toEqual([
    ["prepare",0],["countGuard",10],["count",5269],["generationGuard",10],["generation",2051],["validate",0],
  ]);
});
