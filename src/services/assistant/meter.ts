import "server-only";
import { createHash } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import type { Database } from "@/server/db/connection";
import { buckets, holds, usage } from "@/server/db/schema";
import { GuideError, limits, type Role, lanes } from "@/domain/assistant";
import { guard, microInr, rateId, type Permit } from "./campaign";

export type Tx=Parameters<Parameters<Database["transaction"]>[0]>[0];
const million=1000000n;
const day=86400000;
const ist=19800000;
export type Window="minute"|"day"|"campaign";
export function bounds(now:number,window:Window) {
  if (window==="campaign") return [new Date(0),new Date("9999-12-31T00:00:00Z")];
  const length=window==="minute"?60000:day;
  const offset=window==="day"?ist:0;
  const start=Math.floor((now+offset)/length)*length-offset;
  return [new Date(start),new Date(start+length)];
}
export async function clock(tx:Tx) {
  const result=await tx.execute<{ms:string}>(sql`select floor(extract(epoch from clock_timestamp())*1000)::bigint as ms`);
  return Number(result.rows[0].ms);
}
type Rule=[scope:string,subject:string,window:Window,cap:bigint];
function exhausted() {
  return new GuideError("LIMIT",429,"Guide limit reached. Try later or continue shopping with Explore.");
}

// Unique, fixed windows and ordered row locks serialize competing processes.
async function allocate(tx:Tx,now:number,rules:Rule[],amount:bigint,hold:boolean,funded?:bigint,phaseLimit?:number) {
  const ids:string[]=[];
  for (const [scope,subject,window,limitUnits] of rules.sort(([a],[b])=>a.localeCompare(b))) {
    const [windowStart,windowEnd]=bounds(now,window);
    const subjectDigest=createHash("sha256").update(subject).digest();
    const [row]=await tx.insert(buckets).values({scope,subjectDigest,windowStart,windowEnd,limitUnits})
      .onConflictDoUpdate({target:[buckets.scope,buckets.subjectDigest,buckets.windowStart],
        set:{limitUnits:sql`${buckets.limitUnits}`}}).returning();
    // M8.2D sublimit on the existing development bucket, across all launches.
    const development=BigInt(phaseLimit??10000000);
    if (development<0n || development>30n*million) throw exhausted();
    const cap=scope==="paid-development" ? development :
      scope==="paid-lifetime" && funded!==undefined && funded<limitUnits ? funded : limitUnits;
    if (row.limitUnits!==limitUnits || row.usedUnits+row.heldUnits+amount>cap) throw exhausted();
    await tx.update(buckets).set(hold ? {heldUnits:row.heldUnits+amount} : {usedUnits:row.usedUnits+amount})
      .where(eq(buckets.id,row.id));
    ids.push(row.id);
  }
  return ids;
}
export function traffic(tx:Tx,now:number,id:string,role:Role,network:string) {
  return allocate(tx,now,[
    ["invite-minute",id,"minute",BigInt(limits.minute)],
    ["invite-day",id,"day",BigInt(role==="owner"?limits.evaluation:limits.daily)],
    ["network",network,"minute",BigInt(limits.network)],
    ["global","all","day",BigInt(limits.global)],
  ],1n,false);
}
export function redemption(tx:Tx,now:number,network:string) {
  return allocate(tx,now,[["redeem",network,"minute",12n]],1n,false);
}
export function bootstrapLimit(tx:Tx,now:number,network:string) {
  return allocate(tx,now,[["bootstrap",network,"minute",60n]],1n,false);
}

// Q5. Give each offline simulator process a finite fixture lifetime. Paid
// reservations always use the independent, dated campaign policy below.
export const syntheticRates={
  model:"simulation-v1",version:"fixture-1",validUntil:Date.now()+day,
  input:100n,output:500n,
};
export type Rates=typeof syntheticRates;
export type Counters={input:number;output:number;total:number;cached?:number};
function checkRates(rate:Rates,now:number) {
  if (!rate || rate.version!==syntheticRates.version || rate.model!==syntheticRates.model ||
      !Number.isFinite(rate.validUntil) || now>=rate.validUntil ||
      rate.input!==syntheticRates.input || rate.output!==syntheticRates.output) {
    throw new GuideError("RATES",503,"Guide rates unavailable. Continue with Explore.");
  }
}
export function cost(rate:Rates,input:number,output:number) {
  return BigInt(input)*rate.input+BigInt(output)*rate.output;
}
export async function reserve(tx:Tx,turnId:string,attempt:number,role:Role,rate:Rates|Permit) {
  const now=await clock(tx);
  const paid="activation" in rate;
  if (paid) await guard(tx,rate,now);
  else checkRates(rate,now);
  if (!Number.isInteger(attempt) || attempt<1 || attempt>limits.calls) throw exhausted();
  const lane=lanes[role];
  const allocation=lane==="evaluation" ? limits.evaluationRupees : limits[lane];
  const reservedMicro=paid?microInr(rate,limits.input,limits.output):cost(rate,limits.input,limits.output);
  const prefix=paid?"paid-":"sim-";
  const bucketIds=await allocate(tx,now,[
    [prefix+"day","all","day",BigInt(limits.dailyRupees)*million],
    [prefix+"lifetime","all","campaign",BigInt(limits.lifetime)*million],
    [prefix+lane,"all","campaign",BigInt(allocation)*million],
  ],reservedMicro,true,paid?BigInt(rate.funded)*10000n:undefined,paid?rate.phaseLimit:undefined);
  const [record]=await tx.insert(usage).values({turnId,attempt,model:rate.model,rateVersion:paid?rateId(rate):rate.version,
    simulated:!paid,inputTokens:0,outputTokens:0,reservedMicro,status:"held"}).returning();
  await tx.insert(holds).values(bucketIds.map(bucketId=>({bucketId,usageId:record.id,amountMicro:reservedMicro})));
  return record.id;
}

// Only verified totals release a hold. A late or duplicate reply cannot settle twice.
export async function settle(db:Database,id:string,counters?:Counters|"undispatched",permit?:Permit) {
  return db.transaction(async tx=>{
    const [record]=await tx.select().from(usage).where(eq(usage.id,id)).for("update");
    if (!record || record.simulated===Boolean(permit) || record.rateVersion!==(permit?rateId(permit):syntheticRates.version)
      || record.model!==(permit??syntheticRates).model) throw exhausted();
    if (record.status!=="held") return record.status==="settled";
    const zero=counters==="undispatched";
    const counts=zero?{input:0,output:0,total:0,cached:0}:counters;
    const cached=counts?.cached??0;
    if (!counts || !Number.isInteger(counts.input) || !Number.isInteger(counts.output) ||
        counts.input<(zero?0:1) || counts.output<0 || counts.input>limits.input || counts.output>limits.output ||
        !Number.isInteger(cached) || cached<0 || cached>counts.input || counts.input+counts.output!==counts.total) {
      await tx.update(usage).set({status:"uncertain"}).where(eq(usage.id,id));
      return false;
    }
    const billedMicro=permit?microInr(permit,counts.input,counts.output,cached):cost(syntheticRates,counts.input,counts.output);
    const locked=await tx.select({bucket:buckets,amount:holds.amountMicro}).from(holds)
      .innerJoin(buckets,eq(buckets.id,holds.bucketId)).where(eq(holds.usageId,id)).orderBy(buckets.scope).for("update");
    if (locked.length!==3 || billedMicro>record.reservedMicro) throw exhausted();
    for (const {bucket,amount} of locked) {
      if (amount!==record.reservedMicro) throw exhausted();
      await tx.update(buckets).set({heldUnits:bucket.heldUnits-amount,usedUnits:bucket.usedUnits+billedMicro})
        .where(eq(buckets.id,bucket.id));
    }
    await tx.update(usage).set({status:"settled",billedMicro,inputTokens:counts.input,outputTokens:counts.output,cachedTokens:cached})
      .where(eq(usage.id,id));
    return true;
  });
}
