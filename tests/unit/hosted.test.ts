import {NextRequest} from "next/server";
import {afterEach,expect,test,vi} from "vitest";
import {assistantRequest} from "@/server/assistant-http";
import {localTarget,neonTarget} from "@/server/db/connection";
import {browserConfiguration,configuration} from "@/services/assistant/campaign";
import {simulationEnabled} from "@/server/config";
import {assessHosted,type HostedEvidence} from "@/server/hosted-guide";
import {responsesAdapter} from "@/services/assistant/responses";

vi.mock("server-only",()=>({}));
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.restoreAllMocks();});

const origin="https://shop.example";
const database="postgresql://shopping_app:fixture@ep-example-pooler.ap-southeast-1.aws.neon.tech/shopping_release?sslmode=verify-full";
const production={NODE_ENV:"production",VERCEL:"1",VERCEL_ENV:"production",CART_ORIGIN:origin,
  DATABASE_URL:database,CART_SECRET:"a".repeat(64)} as const;
const hosted={...production,ASSISTANT_MODE:"hosted_demo",AI_ENABLED:"true",
  VERCEL_DEPLOYMENT_ID:"dpl_fixture01",VERCEL_GIT_COMMIT_SHA:"b".repeat(40),
  AI_MODEL:"gpt-5.4-mini-2026-03-17",AI_RATE_VERSION:"standard-20261213"} as const;

// Policy-only synthetic approvals. These never enter the HTTP handler.
const now=Date.parse("2026-12-22T10:00:00+05:30");
const until=now+3600000;
const request={env:hosted,host:"shop.example",scope:"shopping",now} as const;
const release={deployment:"dpl_fixture01",commit:"b".repeat(40),origin,until,shopping:"shop-v2",education:"teach-v1"};
const invitation={id:"one",deployment:"dpl_fixture01",role:"judge",validUntil:until,revoked:false} as const;
const session={guest:"guest",invite:"one",validUntil:until,revoked:false,consent:{shopping:"shop-v2"}};
const ready:HostedEvidence={release,stopped:false,campaign:{active:true,deployment:"dpl_fixture01",until},
  financialAuthority:true,provider:{shopping:true,education:true},guest:"guest",invitation,session};

test.each([["CI","true"],["VERCEL_ENV","preview"],["ASSISTANT_MODE","hosted_demo"],["NODE_ENV","production"]])(
  "Q1 Q5 default provider transport rejects %s before counting",async(key,value)=>{
    vi.stubEnv(key,value);
    const transport=vi.fn(async()=>Response.error());
    vi.stubGlobal("fetch",transport);
    const adapter=responsesAdapter({activation:"fixture",ledger:"fixture",version:"standard-20261213",
      model:"gpt-5.4-mini-2026-03-17",fx:12000,funded:100},"synthetic-only");
    await expect(adapter.request({intent:null},new AbortController().signal,async()=>{},()=>{})).rejects.toMatchObject({code:"DISABLED"});
    expect(transport).not.toHaveBeenCalled();
  });

test("A1 Q2 synthetic admission separates shopping and education and never returns a permit",()=>{
  expect(assessHosted(request,ready)).toEqual({state:"active",reason:"ready"});
  const lesson={...request,scope:"education" as const};
  expect(assessHosted(lesson,ready).state).toBe("consent-required");
  const separate={...ready,session:{...session,consent:{...session.consent,education:"teach-v1"}}};
  expect(assessHosted(lesson,separate).state).toBe("active");
  expect(assessHosted(lesson,{...separate,release:{...release,education:undefined}}).state).toBe("temporarily-unavailable");
  expect(assessHosted(lesson,{...separate,provider:{shopping:true,education:false}}).reason).toBe("provider");
});

const denials:[Partial<HostedEvidence>,string,string][]=[
  [{release:undefined},"temporarily-unavailable","release"],
  [{release:{...release,until:now}},"temporarily-unavailable","release"],
  [{release:{...release,commit:"c".repeat(40)}},"temporarily-unavailable","release"],
  [{release:{...release,deployment:"dpl_other"}},"temporarily-unavailable","release"],
  [{release:{...release,origin:"https://alias.example"}},"temporarily-unavailable","release"],
  [{campaign:undefined},"temporarily-unavailable","campaign"],
  [{campaign:{active:false,deployment:release.deployment,until}},"temporarily-unavailable","campaign"],
  [{campaign:{active:true,deployment:release.deployment,until:now}},"temporarily-unavailable","campaign"],
  [{stopped:true},"disabled","stopped"],
  [{financialAuthority:false},"temporarily-unavailable","finance"],
  [{provider:{shopping:false,education:true}},"temporarily-unavailable","provider"],
  [{invitation:undefined},"invitation-required","invitation"],
  [{invitation:{...invitation,role:"tester"}},"invitation-required","invitation"],
  [{invitation:{...invitation,revoked:true}},"invitation-required","invitation"],
  [{invitation:{...invitation,deployment:"dpl_other"}},"invitation-required","invitation"],
  [{invitation:{...invitation,validUntil:now}},"expired","expiry"],
  [{guest:"another"},"invitation-required","session"],
  [{session:undefined},"invitation-required","session"],
  [{session:{...session,invite:"other"}},"invitation-required","session"],
  [{session:{...session,revoked:true}},"invitation-required","session"],
  [{session:{...session,validUntil:now}},"expired","expiry"],
  [{session:{...session,consent:{}}},"consent-required","consent"],
  [{session:{...session,consent:{shopping:"outdated"}}},"consent-required","consent"],
];
test.each(denials)("A1 Q1 Q2 Q5 independently deny missing or stale evidence #%#",(change,state,reason)=>{
  expect(assessHosted(request,{...ready,...change})).toEqual({state,reason});
  expect(neonTarget("application",hosted).database).toBe("shopping_release");
});

test("P4 Q5 synthetic authority cannot override platform, model, origin or rate guards",()=>{
  for (const change of [{VERCEL_ENV:"preview"},{VERCEL:undefined},{CI:"true"},{VERCEL_DEPLOYMENT_ID:undefined},
    {VERCEL_GIT_COMMIT_SHA:""},{AI_MODEL:"other"},{AI_RATE_VERSION:undefined},{ASSISTANT_MODE:"evaluation"},
    {AI_ENABLED:"yes"},{PW_RELEASE:"1"},{DATABASE_URL:"postgresql://test@127.0.0.1/shopping_evaluation"}]) {
    expect(assessHosted({...request,env:{...hosted,...change}},ready).reason).toBe("configuration");
  }
  expect(assessHosted({...request,host:"alias.example"},ready).reason).toBe("configuration");
  expect(assessHosted({...request,now:Date.parse("2026-12-29T00:00:00+05:30")},ready).reason).toBe("rates");
  expect(assessHosted({...request,now:NaN},ready).reason).toBe("rates");
});

test.each([
  ["manual",{...production,ASSISTANT_MODE:"disabled",AI_ENABLED:"false"}],
  ["absent",production],
  ["invalid",{...production,ASSISTANT_MODE:"unknown",AI_ENABLED:"invalid"}],
  ["incomplete",hosted],
  ["inactive with provider credential",{...production,AI_ENABLED:"true",OPENAI_API_KEY:"synthetic-only"}],
] as const)("P4 Q5 %s Guide configuration cannot break an independent release store",(_,env)=>{
  expect(neonTarget("application",env)).toMatchObject({
    database:"shopping_release",user:"shopping_app",max:4,ssl:{rejectUnauthorized:true},
  });
});

test.each([
  {VERCEL_ENV:"preview"},{NODE_ENV:"development" as const},{VERCEL:undefined},
  {CART_ORIGIN:"https://localhost"},{CART_ORIGIN:"https://shop..example"},{CART_ORIGIN:origin+"/"},
  {CART_SECRET:"short"},{EVALUATION_DATABASE_URL:"local-only"},{GUIDE_TEST_LEDGER:"fixture"},
  {GUIDE_PHASE_CONFIG:"fixture"},{PW_RELEASE:"1"},{PW_GUIDE_HTTP:"1"},{PW_CART_TEST:"1"},
  {ASSISTANT_MODE:"fake"},{ASSISTANT_MODE:"mock-http"},{ASSISTANT_MODE:"evaluation"},{ASSISTANT_MODE:"browser"},
  {DATABASE_URL:database.replace("shopping_app","owner")},{DATABASE_URL:database.replace("-pooler","")},
  {DATABASE_URL:database.replace("release","evaluation")},{DATABASE_URL:database.replace("verify-full","require")},
  {DATABASE_URL:"postgresql://fixture@127.0.0.1/shopping_evaluation"},
])("Q1 Q8 unsafe release configuration rejected #%#",change=>{
  expect(()=>neonTarget("application",{...production,AI_ENABLED:"false",ASSISTANT_MODE:"disabled",...change})).toThrow();
});

test("P4 hosted configuration cannot fall through to local connections or operators",()=>{
  for (const target of ["dev","test","browser","evaluation"] as const)
    expect(()=>localTarget(target,{...hosted,VERCEL:undefined,NODE_ENV:"development",
      DATABASE_URL:"postgresql://fixture@127.0.0.1/shopping_dev",
      EVALUATION_DATABASE_URL:"postgresql://fixture@127.0.0.1/shopping_evaluation"})).toThrow();
  expect(()=>browserConfiguration(hosted)).toThrow();
  expect(()=>configuration(hosted)).toThrow();
  expect(simulationEnabled(hosted)).toBe(false);
});

test.each([
  ["hosted",hosted,"temporarily-unavailable"],
  ["preview",{...hosted,VERCEL_ENV:"preview"},"temporarily-unavailable"],
  ["CI",{...hosted,CI:"true"},"temporarily-unavailable"],
  ["disabled",{...production,AI_ENABLED:"false",ASSISTANT_MODE:"disabled"},"disabled"],
  ["browser",{...hosted,ASSISTANT_MODE:"browser"},"temporarily-unavailable"],
  ["evaluation",{...hosted,ASSISTANT_MODE:"evaluation"},"temporarily-unavailable"],
  ["mock",{...hosted,ASSISTANT_MODE:"mock-http"},"temporarily-unavailable"],
] as const)("A1 Q1 Q2 %s requests never reach a paid or simulated Guide",async(_,env,state)=>{
  for (const [key,value] of Object.entries(env)) vi.stubEnv(key,value);
  vi.stubEnv("OPENAI_API_KEY","synthetic-only-no-dispatch");
  vi.stubEnv("AI_PRIVACY_APPROVED","true");
  vi.stubEnv("AI_COUNT_VERIFIED_FREE","true");
  const transport=vi.fn(async()=>Response.error());
  vi.stubGlobal("fetch",transport);
  const request=new NextRequest(origin+"/api/assistant/session",{headers:{host:"shop.example",origin}});
  const response=await assistantRequest(request,"status");
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(await response.json()).toEqual({enabled:false,state});
  for (const action of ["turn","decision","redeem","end","reset","recovery"] as const) {
    const denied=await assistantRequest(request,action);
    expect(denied.ok).toBe(false);
    expect(denied.headers.has("set-cookie")).toBe(false);
    expect(await denied.json()).toEqual({code:"UNAVAILABLE",message:expect.stringContaining("Explore")});
  }
  expect(transport).not.toHaveBeenCalled();
});
