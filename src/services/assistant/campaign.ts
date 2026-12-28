import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { GuideError } from "@/domain/assistant";
import type { Database } from "@/server/db/connection";
import {hostedRuntime} from "@/server/config";
import { campaign, usage } from "@/server/db/schema";
import type { Tx } from "./meter";

// Standard, global endpoint only. Thousandths of a USD per million text tokens.
export const mini = "gpt-5.4-mini-2026-03-17";
export const schedule = {
  model: mini, version: "standard-20261213", input: 750n, cached: 75n, output: 4500n,
  from: Date.parse("2026-12-13T00:00:00+05:30"),
  until: Date.parse("2026-12-29T00:00:00+05:30"),
} as const;
const positive = z.string().regex(/^[1-9]\d{0,7}$/).transform(Number);
const settings = z.object({
  AI_ENABLED:z.literal("true"), ASSISTANT_MODE:z.enum(["evaluation","browser"]),
  AI_MODEL:z.literal(mini), AI_RATE_VERSION:z.literal(schedule.version),
  AI_LEDGER_ID:z.uuid(), AI_INR_PAISE_PER_USD:positive, AI_FUNDED_PAISE:positive,
  AI_COUNT_VERIFIED_FREE:z.literal("true"), AI_PRIVACY_APPROVED:z.literal("true"),
  OPENAI_API_KEY:z.string().trim().min(20),
});
export type Policy = {ledger:string; fx:number; funded:number; version:string; model:typeof mini};
export type Permit = Policy & {activation:string;phaseLimit?:number};
export const closed = () => new GuideError("DISABLED",503,"Guide disabled. Continue with Explore or your cart.");
export function configuration(env:NodeJS.ProcessEnv=process.env) {
  return parseConfiguration(env,"evaluation");
}
function parseConfiguration(env:NodeJS.ProcessEnv,mode:"evaluation"|"browser") {
  const parsed=settings.safeParse(env);
  if (!parsed.success || parsed.data.ASSISTANT_MODE!==mode || env.CI || hostedRuntime(env) || env.PW_CART_TEST || env.NODE_ENV==="production") throw closed();
  const p=parsed.data;
  return {key:p.OPENAI_API_KEY, policy:{
    ledger:p.AI_LEDGER_ID, fx:p.AI_INR_PAISE_PER_USD, funded:p.AI_FUNDED_PAISE,
    version:p.AI_RATE_VERSION, model:p.AI_MODEL,
  }};
}
// Browser and evaluation launchers are mutually exclusive. Only a child of the
// local operator command receives a current activation and invitation binding.
export const browserOrigin="http://127.0.0.1:3213";
export function browserConfiguration(env:NodeJS.ProcessEnv=process.env) {
  if (env.ASSISTANT_MODE!=="browser" || env.CART_ORIGIN!==browserOrigin ||
      env.NODE_ENV!=="development" || env.Q4_PRODUCTS || env.PW_RELEASE) throw closed();
  const config=parseConfiguration(env,"browser");
  if (config.policy.fx!==12000 || config.policy.funded>50000) throw closed();
  return config;
}
export function validatePolicy(p:Policy, now:number) {
  if (p.version!==schedule.version || p.model!==mini || !Number.isSafeInteger(now) ||
    now<schedule.from || now>=schedule.until || !Number.isSafeInteger(p.fx) || p.fx<=0 ||
    !Number.isSafeInteger(p.funded) || p.funded<=0) throw closed();
}
export function rateId(p:Pick<Policy,"version"|"fx">) {
  return p.version+"-fx"+p.fx;
}
export function microInr(p:Pick<Policy,"fx">,input:number,output:number,cached=0) {
  const units=BigInt(input-cached)*schedule.input+BigInt(cached)*schedule.cached+BigInt(output)*schedule.output;
  return (units*BigInt(p.fx)+99999n)/100000n;
}
// The immutable incident is still visible in reports after its reviewed disposition.
const unresolved=sql`not exists (select 1 from usage_resolution r where r.usage_id=${usage.id})`;
export async function activate(db:Database,policy:Policy):Promise<Permit> {
  validatePolicy(policy,Date.now());
  return db.transaction(async tx=>{
    const [row]=await tx.select().from(campaign).for("update");
    if (!row || row.activation || row.ledgerId!==policy.ledger) throw closed();
    const [outstanding]=await tx.select({id:usage.id}).from(usage)
      .where(and(eq(usage.simulated,false),ne(usage.status,"settled"),unresolved)).limit(1);
    if (outstanding) throw closed();
    const activation=randomUUID();
    await tx.update(campaign).set({activation}).where(eq(campaign.ledgerId,policy.ledger));
    return {...policy,activation};
  });
}
export async function disable(db:Database,permit?:Permit) {
  await db.update(campaign).set({activation:null})
    .where(permit?eq(campaign.activation,permit.activation):eq(campaign.singleton,true));
}
export async function guard(tx:Tx,p:Permit,now:number) {
  validatePolicy(p,now);
  const [row]=await tx.select().from(campaign).where(eq(campaign.ledgerId,p.ledger)).for("update");
  if (row?.activation!==p.activation || !p.activation) throw closed();
  // An unpriced generation must also stop an already-running browser server.
  const [unknown]=await tx.select({id:usage.id}).from(usage)
    .where(and(eq(usage.simulated,false),eq(usage.status,"uncertain"),unresolved)).limit(1);
  if (unknown) throw closed();
}
