import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";

export function localTarget(mode: "dev" | "test", env: NodeJS.ProcessEnv = process.env) {
  const raw = mode === "test" ? env.TEST_DATABASE_URL : env.DATABASE_URL;
  const reject = () => new Error(`Expected a dedicated loopback shopping_${mode} database`);
  if (!raw || raw.includes("?") || raw.includes("#")) throw reject();
  let url: URL;
  try { url = new URL(raw); } catch { throw reject(); }
  if (url.protocol !== "postgresql:" || url.hostname !== "127.0.0.1" ||
      url.pathname !== "/shopping_" + mode || !url.username ||
      (mode === "test" && (env.NODE_ENV === "production" || raw === env.DATABASE_URL))) throw reject();
  return {host:"127.0.0.1", port:Number(url.port || 5432), database:"shopping_" + mode,
    user:decodeURIComponent(url.username), password:decodeURIComponent(url.password)};
}

export function connect(mode: "dev" | "test") {
  const pool = new Pool({...localTarget(mode), max:4, connectionTimeoutMillis: 4000});
  return drizzle(pool);
}

let shared: ReturnType<typeof connect> | undefined;
export function database() {
  return shared ??= connect("dev");
}
export type Database = ReturnType<typeof connect>;
