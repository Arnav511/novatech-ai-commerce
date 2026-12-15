import "server-only";
import {and,eq,sql} from "drizzle-orm";
import {z} from "zod";
import type {Database} from "@/server/db/connection";
import {buckets,campaign,holds,resolutions,usage} from "@/server/db/schema";
import {closed,microInr,mini,rateId,schedule} from "./campaign";

const fields={id:z.uuid(),usageId:z.uuid(),ledger:z.uuid(),evidence:z.string().regex(/^[a-f0-9]{64}$/),
  stopped:z.literal(true),approved:z.literal(true)};
const review=z.discriminatedUnion("method",[
  z.strictObject({...fields,method:z.literal("maximum")}),
  z.strictObject({...fields,method:z.literal("verified"),input:z.int().min(1).max(4000),
    cached:z.int().min(0),output:z.int().min(0).max(500)}),
]);

// Q5. Called only by the private operator CLI. Lock in activation order.
// The original uncertain usage, its links, and each review remain separate.
export async function reconcile(db:Database,request:unknown) {
  const r=review.parse(request);
  const verified=r.method==="verified";
  if (verified && r.cached>r.input) throw closed();
  const rates={version:schedule.version,fx:12000};
  return db.transaction(async tx=>{
    const [pin]=await tx.select().from(campaign).for("update");
    if (!pin || pin.ledgerId!==r.ledger || pin.activation!==null) throw closed();
    const [inflight]=await tx.select({id:usage.id}).from(usage)
      .where(and(eq(usage.simulated,false),eq(usage.status,"held"))).limit(1);
    if (inflight) throw closed();
    const [event]=await tx.select().from(usage).where(eq(usage.id,r.usageId)).for("update");
    if (!event || event.simulated || event.status!=="uncertain" || event.billedMicro!==null ||
        event.model!==mini || event.rateVersion!==rateId(rates) ||
        event.reservedMicro!==microInr(rates,4000,500)) throw closed();
    const history=await tx.select().from(resolutions).where(eq(resolutions.usageId,event.id));
    const existing=history.find(h=>h.id===r.id);
    if (existing) {
      if (existing.method!==r.method || existing.evidence!==r.evidence || (verified &&
        (existing.input!==r.input || existing.cached!==r.cached || existing.output!==r.output))) throw closed();
      return {replay:true,record:existing};
    }
    if (history.length && (!verified || history.length!==1 || history[0].method!=="maximum")) throw closed();
    const previous=history[0]?.accounted??null;
    const amount=verified?microInr(rates,r.input,r.output,r.cached):event.reservedMicro;
    const locked=await tx.select({bucket:buckets,held:holds.amountMicro}).from(holds)
      .innerJoin(buckets,eq(buckets.id,holds.bucketId)).where(eq(holds.usageId,event.id))
      .orderBy(buckets.scope).for("update");
    if (locked.length!==3 || locked[0].bucket.scope!=="paid-day" ||
        !["paid-development","paid-evaluation","paid-demo"].includes(locked[1].bucket.scope) ||
        locked[2].bucket.scope!=="paid-lifetime") throw closed();
    const release=previous===null?event.reservedMicro:0n;
    for (const {bucket,held} of locked) {
      if (held!==event.reservedMicro || bucket.heldUnits<release || bucket.usedUnits<(previous??0n)) throw closed();
      await tx.update(buckets).set({heldUnits:bucket.heldUnits-release,
        usedUnits:bucket.usedUnits+amount-(previous??0n)}).where(eq(buckets.id,bucket.id));
    }
    const [record]=await tx.insert(resolutions).values({id:r.id,usageId:event.id,evidence:r.evidence,
      method:r.method,previous,accounted:amount,...verified?{input:r.input,cached:r.cached,output:r.output}:{}}).returning();
    return {replay:false,record};
  });
}

// Only the final amount per event contributes to effective exposure.
export async function inspectLedger(db:Database,ledger:string) {
  const events=await db.execute(sql`select u.id as usage_id,u.created_at,u.attempt,u.status,u.reserved_micro,
    r.id as review_id,r.method,r.previous_micro,r.accounted_micro,r.input_tokens,r.cached_tokens,r.output_tokens,
    r.evidence_sha256 from usage u left join usage_resolution r on u.id=r.usage_id
    where not u.simulated and u.status <> 'settled' order by u.created_at,r.created_at`);
  const budget=await db.execute(sql`select scope,window_start,used_units,held_units from bucket
    where scope like 'paid-%' order by scope,window_start`);
  const [pin]=await db.select().from(campaign);
  if (!pin || pin.ledgerId!==ledger) throw closed();
  return {active:!!pin.activation,events:events.rows,budget:budget.rows};
}
