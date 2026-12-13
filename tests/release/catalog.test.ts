import {afterAll,expect,test,vi} from "vitest";
import {randomBytes,randomUUID} from "node:crypto";
import {connect} from "@/server/db/connection";
import {catalog} from "@/server/db/catalog";
import {publish} from "@/services/catalog";
import {cartService} from "@/services/cart";
import {mac} from "@/server/security/guest";
import {six} from "../../catalog/six";
import {releaseCatalog} from "../../catalog/release";

vi.mock("server-only",()=>({}));
const db=connect("release-test");
afterAll(async()=>db.$client.end());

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
