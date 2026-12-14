import "server-only";
import {browserConfiguration} from "@/services/assistant/campaign";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

type Target = "dev" | "test" | "browser" | "release-test" | "benchmark" | "evaluation";
export function localTarget(mode: Target, env: NodeJS.ProcessEnv = process.env):{
  host:string;port:number;database:string;user:string;password:string;
} {
  if (mode==="benchmark") {
    if (!["60","600"].includes(env.Q4_PRODUCTS??"") || env.CART_ORIGIN!=="http://127.0.0.1:3212" ||
        env.PW_CART_TEST || env.VERCEL) throw new Error("Expected the isolated Q4 harness");
    return {...localTarget("test",{...env,NODE_ENV:"test"}),database:"shopping_bench_"+env.Q4_PRODUCTS};
  }
  if (mode==="release-test" || (mode==="browser" && env.PW_RELEASE==="1")) {
    if (mode==="browser" && (env.PW_CART_TEST!=="1" || env.CART_ORIGIN!=="http://127.0.0.1:3210")) {
      throw new Error("Expected an isolated release browser harness");
    }
    return {...localTarget("test",{...env,NODE_ENV:"test"}),database:"shopping_release_test"};
  }
  const dbName = mode==="dev" ? "shopping_dev" : mode==="evaluation" ? "shopping_evaluation" : "shopping_test";
  const raw = mode==="dev" ? env.DATABASE_URL : mode==="evaluation" ? env.EVALUATION_DATABASE_URL : env.TEST_DATABASE_URL;
  const reject = () => new Error(`Expected a dedicated loopback ${dbName} database`);
  if (!raw || raw.includes("?") || raw.includes("#")) throw reject();
  let url: URL;
  try { url = new URL(raw); } catch { throw reject(); }
  if (url.protocol !== "postgresql:" || url.hostname !== "127.0.0.1" ||
      url.pathname !== "/"+dbName || !url.username ||
      (mode==="evaluation" && (env.CI || env.VERCEL || env.PW_CART_TEST || raw===env.TEST_DATABASE_URL)) ||
      (mode!=="dev" && raw===env.DATABASE_URL) ||
      (mode==="test" && env.NODE_ENV==="production") ||
      (mode==="browser" && (env.PW_CART_TEST!=="1" || !/^http:\/\/127\.0\.0\.1:321[01]$/.test(env.CART_ORIGIN??"")))) throw reject();
  return {host:"127.0.0.1", port:Number(url.port || 5432), database:dbName,
    user:decodeURIComponent(url.username), password:decodeURIComponent(url.password)};
}

export function connect(mode: Target) {
  const pool = new Pool({...localTarget(mode), max:4, connectionTimeoutMillis: 4000});
  return drizzle(pool);
}

// Remote connectivity has no fallback from local tools, previews or CI.
export function neonTarget(kind:"application"|"maintenance",env:NodeJS.ProcessEnv=process.env) {
  const reject=()=>new Error("Invalid database or release configuration");
  const app=kind==="application";
  if ((env.CI && !env.VERCEL) || env.PW_CART_TEST || env.Q4_PRODUCTS || env.TEST_DATABASE_URL) throw reject();
  if (app && (env.VERCEL!=="1" || env.VERCEL_ENV!=="production" || env.NODE_ENV!=="production" ||
      !/^https:\/\/[a-z0-9.-]+$/.test(env.CART_ORIGIN??"") || env.MIGRATION_DATABASE_URL ||
      env.AI_ENABLED!=="false" || env.ASSISTANT_MODE!=="disabled" || env.OPENAI_API_KEY)) throw reject();
  if (!app && env.VERCEL) throw reject();
  let url:URL;
  try {url=new URL((app?env.DATABASE_URL:env.MIGRATION_DATABASE_URL)??"");} catch {throw reject();}
  if (url.protocol!=="postgresql:" || !/^ep-[a-z0-9-]+\.[a-z0-9.-]+\.neon\.tech$/.test(url.hostname) ||
    url.hostname.split(".")[0].endsWith("-pooler")!==app || !url.username || !url.password ||
    url.pathname!=="/shopping_release" || (url.port && url.port!=="5432") || url.hash ||
    url.search!=="?sslmode=verify-full") throw reject();
  return {host:url.hostname,database:"shopping_release",port:5432,user:decodeURIComponent(url.username),
    password:decodeURIComponent(url.password),ssl:{rejectUnauthorized:true},max:app?4:1,connectionTimeoutMillis:10000};
}
export function releaseConnection(kind:"application"|"maintenance") {
  return drizzle(new Pool(neonTarget(kind)));
}

let shared: ReturnType<typeof connect> | undefined;
export function database() {
  if (process.env.VERCEL) return shared ??= releaseConnection("application");
  if (process.env.ASSISTANT_MODE==="browser") {
    browserConfiguration();
    if (!process.env.GUIDE_ACTIVATION || !process.env.GUIDE_INVITE_ID) throw new Error("Missing local launch");
    return shared ??= connect("evaluation");
  }
  return shared ??= connect(process.env.Q4_PRODUCTS ? "benchmark" : process.env.PW_CART_TEST==="1" ? "browser" : "dev");
}
export type Database = ReturnType<typeof connect>;
