import { afterAll, beforeAll, expect, test, vi } from "vitest";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { six } from "../../catalog/six";
import { connect } from "../../src/server/db/connection";
import { catalog } from "../../src/server/db/catalog";
import { publish } from "../../src/services/catalog";

vi.mock("server-only", () => ({}));
const db = connect("test");
const repo = catalog(db);
const pool = db.$client;

beforeAll(async () => {
  await migrate(db, {migrationsFolder:"drizzle"});
  await publish(db,six);
}, 20000);
afterAll(async () => { await pool.end(); });

test("C1–C6 deterministic import and product relationships", async () => {
  const first = await repo.list({category:"electronics"});
  expect(first).toHaveLength(6);
  expect(await repo.categories()).toHaveLength(4);
  const keyboard = first.find(p => p.sku === "KB-BLUE")!;
  const detail = await repo.detail(keyboard.id);
  expect(detail?.options).toHaveLength(3);
  expect(detail?.gallery[0].approved).toBe(true);
  expect(detail?.specifications.some(f => f.code === "layout")).toBe(true);
  await publish(db,six);
  expect(await repo.detail(keyboard.id)).toEqual(detail);
  expect(await repo.list()).toEqual(first);
  expect((await pool.query("select count(*)::int n from variant")).rows[0].n).toBe(9);
});

test("S2–S5 price and facets apply to one sellable SKU", async () => {
  const filter = {category:"keyboards",maxPaise:350000n,facets:{color:["black"],layout:["75%"]}};
  expect(await repo.list(filter)).toEqual([]);
  const blue = await repo.list({...filter,facets:{color:["black","blue"],connections:["Bluetooth"]}});
  expect(blue.map(x => x.sku)).toEqual(["KB-BLUE"]);
  expect((await repo.list({facets:{color:["red"]}}))[0].stock).toBe(0);
  expect(await repo.list({inStock:true,facets:{color:["red"]}})).toEqual([]);
  expect((await repo.list({facets:{microphone:[false]}}))[0].sku).toBe("HP-TRAVEL");
  expect((await repo.list({facets:{weight:[60]}}))[0].sku).toBe("MS-SWIFT");
});

test("S2 S3 S5 keyword, relevance and variant-qualified display order", async () => {
  expect((await repo.list({q:" ONLINE study "})).map(p=>p.name)).toEqual(["Classroom Talk"]);
  expect(await repo.list({q:"%"})).toEqual([]);
  expect((await repo.list({q:"demo k75"})).map(p=>p.name)).toEqual(["Orbit 75"]);
  expect((await repo.list({q:"orbit",sort:"relevance"}))[0].matchingSkus).toEqual(["KB-BLUE","KB-BLACK","KB-RED"]);
  const sold = await repo.list({category:"keyboards",inStock:false});
  expect(sold.map(p=>[p.sku,p.pricePaise,p.matchingSkus])).toEqual([["KB-RED",299900n,["KB-RED"]]]);
  const byName = await repo.list({sort:"nameDesc"});
  expect(byName.map(p=>p.name)).toEqual(["Swift 60","Orbit 75","Ledger Full","Desk Glide","Classroom Talk","Transit 40"]);
});

test("C2 C5 a price change increments only its own revision", async () => {
  const [keyboard] = await repo.list({facets:{layout:["75%"]}});
  const original = (await repo.detail(keyboard.id))!.options;
  const copy = structuredClone(six);
  copy[0].variants[0].price = "3399.50";
  try {
    await publish(db,copy);
    const updated = (await repo.detail(keyboard.id))!.options;
    expect(updated).toEqual(original.map(v => v.sku === "KB-BLUE"
      ? {...v, pricePaise:339950n, revision:v.revision+1n} : v));
  } finally {
    await publish(db,six);
  }
});

test("C2 late identity failure rolls back earlier updates", async () => {
  const bad = structuredClone(six);
  bad[0].variants[0].price = "1.00";
  bad[5].variants[0].specs.color = "blue";
  await expect(publish(db,bad)).rejects.toThrow(/identity change/);
  expect((await repo.list({facets:{color:["blue"],layout:["75%"]}}))[0].pricePaise).toBe(329950n);
});

test("C1 C5 C6 database rejects cycles, invalid terms and mismatched media", async () => {
  for (const statement of [
    "update category set parent_id=(select id from category where slug='mice') where slug='electronics'",
    "update variant set stock=-1",
    "update variant set price_paise=0",
    "update variant set currency='USD'",
    "update variant set sku='DUP'",
    "update media set variant_id=(select id from variant where sku='KB-BLUE')",
  ]) {
    await expect(pool.query(statement)).rejects.toMatchObject({code:expect.stringMatching(/^(23|P0001)/)});
  }
});
