import {afterAll,expect,test,vi} from "vitest";
import {randomBytes,randomUUID} from "node:crypto";
import {connect} from "@/server/db/connection";
import {catalog} from "@/server/db/catalog";
import {eligible} from "@/services/assistant/tools";
import {emptySearch,type Search} from "@/domain/assistant";
import {card,explain,ranking} from "@/domain/recommendation";
import {publish} from "@/services/catalog";
import {cartService} from "@/services/cart";
import {mac} from "@/server/security/guest";
import {six} from "../../catalog/six";
import {releaseCatalog} from "../../catalog/release";

vi.mock("server-only",()=>({}));
const db=connect("release-test");
afterAll(async()=>db.$client.end());

test("A1 A2 C3 C5 same-SKU evidence, preference hits, unknowns and local ranking",async()=>{
  const query:Search={...emptySearch,category:"mouse",keywords:["gaming"],conditions:[
    {code:"weight",operator:"lt",values:["65"],strength:"required"},
    {code:"color",operator:"eq",values:["white"],strength:"preferred"},
  ]};
  const {products}=await eligible(db,query);
  expect(products.map(p=>p.sku)).toEqual(["MS-AIM","MS-SWIFT"]);
  for (const p of products) {
    const details=await catalog(db).detail(p.id);
    expect(details?.options.find(o=>o.id===p.variantId)?.sku).toBe(p.sku);
    for (const check of p.evidence.checks) {
      const row=details?.specifications.find(f=>f.code===check.requirement.code && (!f.value.variantId || f.value.variantId===p.variantId));
      expect(check.fact?.id).toBe(row?.value.id);
      expect(p.factIds).toContain(check.fact?.id);
    }
    expect(card(p)).not.toHaveProperty("evidence");
  }
  expect(products[0].evidence.checks[0]).toMatchObject({status:"match",fact:{value:54,unit:"g",state:"known"}});
  expect(products[1].evidence.checks[1]).toMatchObject({status:"miss",fact:{value:"black"}});
  const ranked=products.slice().reverse().sort(ranking(query,{directions:["price"],priorities:["price"],globalPrice:false}));
  expect(ranked[0].sku).toBe("MS-SWIFT");
  expect(explain(ranked,query)?.tradeoff).toContain("white");

  const battery:Search={...emptySearch,category:"headphones",conditions:[
    {code:"battery",operator:"gt",values:["10"],strength:"preferred"}]};
  const list=await eligible(db,battery,undefined,60);
  for (const [sku,status] of [["HP-LITE","unknown"],["HP-CAMPUS","inapplicable"],["HP-FOCUS","match"]])
    expect(list.products.find(p=>p.sku===sku)?.evidence.checks[0].status).toBe(status);
  const hard=await eligible(db,{...battery,conditions:[{...battery.conditions[0],strength:"required"}]},undefined,60);
  expect(hard.products.map(p=>p.sku)).not.toContain("HP-LITE");
  expect(hard.products.map(p=>p.sku)).not.toContain("HP-CAMPUS");
});

test("C1–C6 exact release count, stable repeat and independently isolated six fixtures",async()=>{
  const repo=catalog(db),before=await repo.list();
  await publish(db,releaseCatalog,true);
  expect(await repo.list()).toEqual(before);
  expect(before).toHaveLength(30);
  for (const category of ["keyboards","mice","headphones"]) {
    const family=await repo.list({category});
    expect(family).toHaveLength(10);
    expect(family.some(p=>p.stock>0)).toBe(true);
    expect(family.some(p=>p.matchingSkus.length>1)).toBe(true);
  }
  expect(releaseCatalog.slice(0,6)).toEqual(six);
  expect(await repo.list({category:"keyboards",inStock:true,facets:{color:["black"],connections:["Bluetooth"]},maxPaise:299999n}))
    .toEqual([]);
  expect((await repo.list({purpose:"content creation"})).map(p=>p.name)).toContain("Edit Monitor");
});

test("C3–C6 bad media, typed values and a conflicting SKU leave the published catalog intact",async()=>{
  const repo=catalog(db),before=await repo.list();
  const [entry,other]=structuredClone(releaseCatalog.slice(-2));
  await expect(publish(db,[{...entry,images:[{...entry.images[0],assetPath:"https://example.test/image"}]}])).rejects.toThrow(/assetPath/);
  await expect(publish(db,[{...entry,specs:{...entry.specs,battery:false}}])).rejects.toThrow(/battery/);
  await expect(publish(db,[{...entry,name:"Must roll back"},
    {...other,variants:[{...other.variants[0],sku:"KB-FULL"}]}])).rejects.toThrow(/identity change/);
  expect(await repo.list()).toEqual(before);
});

test("G3 one editorial update preserves unrelated product and guest cart identity",async()=>{
  vi.stubEnv("CART_SECRET",randomBytes(32).toString("hex"));
  const service=cartService(db),g=await service.bootstrap("");
  const row=(await catalog(db).list({q:"Orbit 75"}))[0];
  try {
    await service.mutate(g.token,{kind:"add",key:randomUUID(),expected:"0",sku:row.sku,quantity:1,seenPrice:"3299.50",
      seenVariantRevision:String(row.revision)});
    await publish(db,[{...six[0],description:"Editorial update for regression verification."}]);
    expect((await service.read(g.token)).lines[0]).toMatchObject({sku:"KB-BLUE",productId:row.id,unitPrice:"3299.50"});
    expect((await catalog(db).list({q:"Orbit 75"}))[0].id).toBe(row.id);
    const untouched=await catalog(db).list({q:"Swift 60"});
    expect(untouched[0].description).toBe(six[2].description);
  } finally {
    await publish(db,[six[0]]);
    await db.$client.query("delete from guest where token_digest=$1",[mac("identity",g.token)]);
    vi.unstubAllEnvs();
  }
});
