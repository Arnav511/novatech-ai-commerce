import { randomBytes, randomUUID } from "node:crypto";
import { beforeAll, afterAll, test, expect, vi } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { six } from "../../catalog/six";
import { connect } from "../../src/server/db/connection";
import { publish } from "../../src/services/catalog";
import { cartService, purgeExpired } from "../../src/services/cart";
import { mac } from "../../src/server/security/guest";
import type { Command } from "../../src/domain/cart";

vi.mock("server-only",()=>({}));
const db=connect("test");
const pool=db.$client;
const service=cartService(db);
const guests:Buffer[]=[];
async function create() {
  const guest=await service.bootstrap("");
  guests.push(mac("identity",guest.token));
  return guest;
}
async function add(sku="KB-BLUE",expected="0",quantity=1) {
  const {rows:[row]}=await pool.query("select revision,price_paise from variant where sku=$1",[sku]);
  const paise=BigInt(row.price_paise);
  return {kind:"add",key:randomUUID(),expected,sku,quantity,seenVariantRevision:row.revision,
    seenPrice:String(paise/100n)+"."+String(paise%100n).padStart(2,"0")} as const;
}
beforeAll(async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  await migrate(db,{migrationsFolder:"drizzle"});
  await publish(db,six);
},20000);
afterAll(async()=>{
  for (const digest of guests) await pool.query("delete from guest where token_digest=$1",[digest]);
  vi.unstubAllEnvs();
  await pool.end();
});

test("G1 G2 G3 guests isolate exact lines, old receipts return fresh state after clear",async()=>{
  const {token}=await create();
  const other=await create();
  const first=await add();
  const before=await pool.query("select sku,stock from variant order by sku");
  await service.mutate(token,first);
  await service.mutate(token,await add("KB-BLUE","1"));
  const result=await service.mutate(token,await add("KB-BLACK","2"));
  expect(result.cart).toMatchObject({count:3,subtotal:"10898.00",revision:"3"});
  expect(result.cart.lines).toHaveLength(2);
  expect((await service.bootstrap(token)).cart).toEqual(result.cart);
  expect((await service.read(other.token)).count).toBe(0);
  await expect(service.operation(other.token,first.key)).rejects.toMatchObject({status:404});
  await expect(service.mutate(other.token,{kind:"remove",sku:first.sku,expected:"0",key:randomUUID()})).rejects.toMatchObject({status:404});
  await expect(service.read("invalid")).rejects.toMatchObject({status:401});
  const removed=await service.mutate(token,{kind:"remove",sku:"KB-BLACK",expected:"3",key:randomUUID()});
  expect(removed.cart.subtotal).toBe("6599.00");
  await service.mutate(token,{kind:"clear",expected:"4",key:randomUUID()});
  expect(await service.mutate(token,first)).toMatchObject({committedRevision:"1",replayed:true,cart:{revision:"5",count:0}});
  expect((await pool.query("select sku,stock from variant order by sku")).rows).toEqual(before.rows);
});

test("G3 Q1 duplicate requests, lost response, stale and conflicting writes serialize",async()=>{
  const {token}=await create();
  const first=await add();
  const duplicates=await Promise.all([service.mutate(token,first),service.mutate(token,first)]);
  expect(duplicates.filter(op=>op.replayed)).toHaveLength(1);
  expect((await service.operation(token,first.key)).cart.count).toBe(1);
  await expect(service.mutate(token,{...first,quantity:2})).rejects.toMatchObject({code:"KEY"});
  const competing=await Promise.allSettled(["KB-BLACK","MS-DESK"].map(async sku=>service.mutate(token,await add(sku,"1"))));
  expect(competing.filter(r=>r.status==="fulfilled")).toHaveLength(1);
  expect(competing.find(r=>r.status==="rejected")).toMatchObject({reason:{code:"STALE"}});
  expect((await service.read(token)).revision).toBe("2");
  expect((await service.mutate(token,first)).cart.count).toBe(2);
});

test("G2 inactivity is enforced before cleanup, reads and retries never extend it",async()=>{
  const {token}=await create();
  const digest=mac("identity",token);
  async function age(seconds:number) {
    await pool.query(`update guest set last_active_at=now()-interval '720 hours'+$1*interval '1 second',
      expires_at=now()+$1*interval '1 second' where token_digest=$2`,[seconds,digest]);
  }
  const cmd=await add();
  await service.mutate(token,cmd);
  await age(10);
  const before=await service.read(token);
  expect(before.count).toBe(1);
  expect((await service.bootstrap(token)).cart.expiresAt).toBe(before.expiresAt);
  expect((await service.mutate(token,cmd)).cart.expiresAt).toBe(before.expiresAt);
  const touch:Command={kind:"touch",key:randomUUID()};
  const open=await service.mutate(token,touch);
  expect(open.cart.revision).toBe("1");
  expect(open.cart.expiresAt>before.expiresAt).toBe(true);
  expect((await service.mutate(token,touch)).cart.expiresAt).toBe(open.cart.expiresAt);
  await age(0);
  await expect(service.read(token)).rejects.toMatchObject({status:401});
  await expect(service.mutate(token,cmd)).rejects.toMatchObject({status:401});
  const fresh=await service.bootstrap(token);
  guests.push(mac("identity",fresh.token));
  expect(fresh.token!==token).toBe(true);
  expect(fresh.cart.count).toBe(0);
  await purgeExpired(db);
  expect((await pool.query("select id from guest where token_digest=$1",[digest])).rowCount).toBe(0);
  expect((await service.read(fresh.token)).count).toBe(0);
});

test("G1 G3 the ₹80/₹120 fixture, last-unit sharing and exact subtotal correction",async()=>{
  const fixture=structuredClone(six[0]);
  fixture.variants[0].price="80.00";
  fixture.variants[1].price="120.00";
  const first=await create();
  const second=await create();
  try {
    await publish(db,[fixture]);
    await service.mutate(first.token,await add());
    await service.mutate(first.token,await add("KB-BLUE","1"));
    const both=await service.mutate(first.token,await add("KB-BLACK","2"));
    expect(both.cart.subtotal).toBe("280.00");
    const shared=await service.mutate(second.token,await add("KB-BLACK"));
    expect(shared.cart.subtotal).toBe("120.00");
    const remaining=await service.mutate(first.token,{kind:"remove",sku:"KB-BLACK",expected:"3",key:randomUUID()});
    expect(remaining.cart.subtotal).toBe("160.00");
    fixture.variants[0].price="90.00";
    fixture.variants[0].stock=1;
    fixture.variants[1].stock=0;
    await publish(db,[fixture]);
    expect((await service.read(second.token)).subtotal).toBe("0.00");
    const changed=await service.read(first.token);
    expect(changed.lines[0]).toMatchObject({quantity:2,previousPrice:"80.00",unitPrice:"90.00",included:false});
    const corrected=await service.mutate(first.token,{...await add("KB-BLUE","4"),kind:"set"});
    expect(corrected.cart.subtotal).toBe("90.00");
  } finally {await publish(db,six);}
});

test("G3 stale price, excess stock, corrections and retirement preserve the line",async()=>{
  const {token}=await create();
  const original=await add("KB-BLUE","0",2);
  await service.mutate(token,original);
  const update=(changes:string)=>pool.query("update variant set "+changes+", revision=revision+1 where sku='KB-BLUE'");
  try {
    await update("price_paise=9000,stock=1");
    const restored=await service.read(token);
    expect(restored.subtotal).toBe("0.00");
    expect(restored.lines[0]).toMatchObject({quantity:2,previousPrice:"3299.50",included:false});
    expect(restored.lines[0].warnings).toHaveLength(2);
    const stale={...original,kind:"set",quantity:1,key:randomUUID(),expected:"1"} as const;
    await expect(service.mutate(token,stale)).rejects.toMatchObject({code:"TERMS"});
    const correction={...await add("KB-BLUE","1"),kind:"set"} as const;
    expect((await service.mutate(token,correction)).cart.subtotal).toBe("90.00");
    await expect(service.mutate(token,await add("KB-BLUE","2"))).rejects.toMatchObject({code:"STOCK"});
    await update("active=false");
    await expect(service.mutate(token,await add("KB-BLUE","2"))).rejects.toMatchObject({code:"UNAVAILABLE"});
    expect((await service.read(token)).lines[0].included).toBe(false);
    const removed=await service.mutate(token,{kind:"remove",sku:original.sku,key:randomUUID(),expected:"2"});
    expect(removed.cart.count).toBe(0);
  } finally {await publish(db,six);}
});

test("G1 G3 exact colour changes are atomic, versioned and replayable",async()=>{
  const {token}=await create();
  await service.mutate(token,await add());
  const replace=async(target:string)=>({...await add(target,"1"),kind:"set" as const,sku:"KB-BLUE",replaceWith:target});
  await expect(service.mutate(token,await replace("MS-DESK"))).rejects.toMatchObject({status:422});
  await expect(service.mutate(token,await replace("KB-RED"))).rejects.toMatchObject({status:422});
  const black=await replace("KB-BLACK");
  await expect(service.mutate(token,{...black,seenPrice:"0.01"})).rejects.toMatchObject({status:409});
  expect((await service.read(token)).lines.map(l=>l.sku)).toEqual(["KB-BLUE"]);
  const result=await service.mutate(token,black);
  expect(result.cart.lines.map(l=>l.sku)).toEqual(["KB-BLACK"]);
  expect((await service.mutate(token,black)).replayed).toBe(true);
  expect((await service.read(token)).count).toBe(1);
});
