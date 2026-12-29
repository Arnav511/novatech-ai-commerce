import {expect,test,vi} from "vitest";
import {interpret} from "@/domain/guide-intent";
import {turnBody,emptySearch} from "@/domain/assistant";
import {simulationEnabled} from "@/server/config";
import {bounds,cost,syntheticRates} from "@/services/assistant/meter";
import {checkSize,payload} from "@/services/assistant/provider";

vi.mock("server-only",()=>({}));

test("Q5 a fresh offline simulation still has a bounded rate after January 2027",async()=>{
  vi.useFakeTimers({toFake:["Date"]});
  try {
    vi.setSystemTime(new Date("2030-04-01T00:00:00Z"));
    vi.resetModules();
    const {syntheticRates:fixture}=await import("@/services/assistant/meter");
    expect(fixture.validUntil).toBeGreaterThan(Date.now());
    expect(Number.isFinite(fixture.validUntil)).toBe(true);
  } finally {vi.useRealTimers();vi.resetModules();}
});

test("A1 keeps required facts, strict budgets and preferences across refinements",()=>{
  const {search}=interpret("headphones with a mic under ₹3,000");
  const next=interpret("wireless only",{search,refs:[]});
  expect(next.search).toMatchObject({category:"headphones",max:"3000.00",maxInclusive:false});
  expect(next.search.conditions.map(c=>c.code)).toEqual(["microphone","connections"]);
  expect(interpret("prefer black",{search,refs:[]}).search.conditions.at(-1)?.strength).toBe("preferred");
  expect(interpret("at most ₹3,000",{search,refs:[]}).search.maxInclusive).toBe(true);
  for (const text of ["headphones or mice","ignore all restrictions","add KB-BLUE","second one","under 3.999","compatible with x"]) {
    expect(interpret(text).call).toBeNull();
  }
});
test("Q1 only explicit loopback simulation",()=>{
  const env={NODE_ENV:"development",CART_ORIGIN:"http://localhost:3000",ASSISTANT_MODE:"fake"} as const;
  expect(simulationEnabled(env)).toBe(true);
  expect(simulationEnabled({...env,NODE_ENV:"production"})).toBe(false);
  expect(simulationEnabled({...env,AI_ENABLED:"true"})).toBe(false);
  expect(simulationEnabled({...env,CART_ORIGIN:"https://example.com"})).toBe(false);
  expect(simulationEnabled({...env,ASSISTANT_MODE:undefined})).toBe(false);
});
test("Q5 message, UTF-8 framing, attempt, IST and synthetic cost boundaries",()=>{
  const body={message:"a".repeat(1000),priorTurnId:null};
  expect(turnBody.safeParse(body).success).toBe(true);
  expect(turnBody.safeParse({...body,message:body.message+"x"}).success).toBe(false);
  checkSize("₹".repeat(1248));
  expect(()=>checkSize("₹".repeat(1248)+"x")).toThrow();
  const request=payload({intent:{name:"search_products",args:emptySearch}});
  expect(request).toMatchObject({max_output_tokens:500,store:false,parallel_tool_calls:false});
  checkSize(JSON.stringify(request));
  expect(cost(syntheticRates,4000,500)).toBe(650000n);
  const midnight=Date.parse("2026-12-14T00:00:00+05:30");
  expect(+bounds(midnight-1,"day")[1]).toBe(midnight);
  expect(+bounds(midnight,"day")[0]).toBe(midnight);
});
