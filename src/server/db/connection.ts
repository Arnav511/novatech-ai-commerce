import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

type Target = "dev" | "test" | "browser";
export function localTarget(mode: Target, env: NodeJS.ProcessEnv = process.env) {
  const dbName = mode==="dev" ? "shopping_dev" : "shopping_test";
  const raw = mode==="dev" ? env.DATABASE_URL : env.TEST_DATABASE_URL;
  const reject = () => new Error(`Expected a dedicated loopback ${dbName} database`);
  if (!raw || raw.includes("?") || raw.includes("#")) throw reject();
  let url: URL;
  try { url = new URL(raw); } catch { throw reject(); }
  if (url.protocol !== "postgresql:" || url.hostname !== "127.0.0.1" ||
      url.pathname !== "/"+dbName || !url.username ||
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

let shared: ReturnType<typeof connect> | undefined;
export function database() {
  return shared ??= connect(process.env.PW_CART_TEST==="1" ? "browser" : "dev");
}
export type Database = ReturnType<typeof connect>;
