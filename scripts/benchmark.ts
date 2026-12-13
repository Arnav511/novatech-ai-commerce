import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { cpus, release, totalmem } from "node:os";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { chromium } from "@playwright/test";
import { releaseCatalog } from "../catalog/release";
import { connect,localTarget } from "@/server/db/connection";
import { publish } from "@/services/catalog";

const origin="http://127.0.0.1:3212";
const size=process.argv[2];
const mode=process.argv[3]??"load";
async function fixture() {
  const {database}=localTarget("benchmark");
  const admin=new Pool(localTarget("test"));
  try {
    const info=await admin.query("select shobj_description(oid,'pg_database') as tag from pg_database where datname=$1",[database]);
    if (!info.rowCount) {
      // Only the two exact names derived by localTarget can reach DDL.
      await admin.query("create database "+database);
      await admin.query("comment on database "+database+" is 'nova-q4-v1'");
    } else if (info.rows[0].tag!=="nova-q4-v1") throw Error("foreign database");
  } finally {await admin.end();}
  const db=connect("benchmark");
  try {
    await migrate(db,{migrationsFolder:"drizzle"});
    const data=Array.from({length:Number(size)/30},(_,i)=>releaseCatalog.map(p=>({
      ...p,key:p.key+"-"+i,name:p.name+" "+i,model:p.model+"-"+i,
      variants:p.variants.map(v=>({...v,sku:v.sku+"-"+i})),
    }))).flat();
    await publish(db,data);
    const {rows:[stats]}=await db.$client.query("select current_setting('server_version') as postgres, count(distinct product_id)::int as products,count(*)::int as skus from variant");
    if (stats.products!==Number(size) || stats.skus!==data.length*39/30) throw Error("fixture drift");
    console.log({database,...stats,cpu:cpus()[0].model,logical:cpus().length,memoryBytes:totalmem(),os:release(),node:process.version});
    return (await db.$client.query("select product_id from variant where sku='KB-FULL-0'")).rows[0].product_id as string;
  } finally {await db.$client.end();}
}

async function mobile(id:string) {
  const browser=await chromium.launch({channel:process.env.PW_CHANNEL});
  console.log("Cold mobile",browser.version());
  let passed=true;
  try {
    for (const path of ["/","/products","/products/"+id]) {
      const samples:number[]=[];
      for (let i=0;i<10;i++) {
        const page=await browser.newPage({viewport:{width:360,height:800},isMobile:true,hasTouch:true,deviceScaleFactor:1});
        await page.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
        const session=await page.context().newCDPSession(page);
        await session.send("Network.enable");
        await session.send("Network.setCacheDisabled",{cacheDisabled:true});
        await session.send("Network.emulateNetworkConditions",{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:93750});
        await session.send("Emulation.setCPUThrottlingRate",{rate:4});
        await page.addInitScript(()=>{
          new PerformanceObserver(list=>{
            for (const entry of list.getEntries()) {
              document.documentElement.dataset.lcp=String(entry.startTime);
              const paint=entry as LargestContentfulPaint;
              document.documentElement.dataset.largest=paint.url||paint.element?.tagName;
            }
          }).observe({type:"largest-contentful-paint",buffered:true});
        });
        const response=await page.goto(origin+path,{waitUntil:"networkidle",timeout:90000});
        if (!response?.ok()) throw Error("page failed");
        await page.locator(path==="/products"?".product-grid":"main h1").first().waitFor();
        await page.waitForTimeout(1000);
        const lcp=Number(await page.locator("html").getAttribute("data-lcp"));
        if (i===0) console.log(await page.evaluate(()=>({
          largest:document.documentElement.dataset.largest,
          transfers:(performance.getEntriesByType("resource") as PerformanceResourceTiming[])
            .filter(e=>e.startTime<2000).map(e=>[new URL(e.name).pathname.split("/").pop(),Math.round(e.startTime),Math.round(e.responseEnd),e.encodedBodySize]),
        })));
        if (!(lcp>0)) throw Error("missing paint");
        samples.push(Math.ceil(lcp));
        await page.context().close();
      }
      const within=samples.filter(n=>n<=2500).length;
      console.log({path,samples,within});
      if (within<8) passed=false;
    }
  } finally {await browser.close();}
  if (!passed) process.exitCode=1;
}

async function main() {
  if (!["60","600"].includes(size) || !["load","mobile"].includes(mode)) throw Error();
  Object.assign(process.env,{Q4_PRODUCTS:size,CART_ORIGIN:origin,CART_SECRET:randomBytes(32).toString("hex"),
    AI_ENABLED:"false",ASSISTANT_MODE:"disabled"});
  const id=await fixture();
  const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p","3212"],
    {stdio:["ignore","pipe","inherit"],windowsHide:true});
  try {
    await new Promise<void>((resolve,reject)=>{
      const timer=setTimeout(reject,30000);
      server.once("exit",()=>{clearTimeout(timer);reject();});
      server.stdout.on("data",data=>{if (/ready/i.test(String(data))) {clearTimeout(timer);resolve();}});
    });
    if (!(await fetch(origin+"/products?q=Orbit",{redirect:"error"})).ok) throw Error();
    if (mode==="mobile") await mobile(id);
    else {
      const k6=spawn("k6",["run","--no-usage-report","--quiet","scripts/load.js"],{stdio:"inherit",windowsHide:true,
        env:{NODE_ENV:"test",PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:process.env.TEMP,Q4_PRODUCTS:size}});
      const [code]=await once(k6,"exit");
      if (code!==0) process.exitCode=1;
    }
  } finally {server.kill();}
}
main().catch(()=>{console.error("Q4 failed. Check fixture permissions, production build, port 3212, browser and k6.");process.exitCode=1;});
