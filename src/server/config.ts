import "server-only";
import { z } from "zod";

const config = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  // The storefront never accepts the operator-only evaluation mode.
  AI_ENABLED: z.literal("false").default("false"),
});

export function readConfig() {
  const result = config.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    AI_ENABLED: process.env.AI_ENABLED,
  });
  if (!result.success) throw new Error("Invalid server configuration");
  return result.data;
}

// P4. Partial hosting metadata must never select a local operator or fixture.
export function hostedRuntime(env:NodeJS.ProcessEnv) {
  return env.ASSISTANT_MODE==="hosted_demo" || !!(env.VERCEL || env.VERCEL_ENV ||
    env.VERCEL_DEPLOYMENT_ID || env.VERCEL_GIT_COMMIT_SHA);
}

// Only the platform, storefront secrets and deployment isolation are mandatory.
// Missing or malformed optional Guide settings are handled by Guide admission.
export function productionStorefront(env:NodeJS.ProcessEnv) {
  const origin=env.CART_ORIGIN;
  if (env.VERCEL!=="1" || env.VERCEL_ENV!=="production" || env.NODE_ENV!=="production" ||
      !origin || !/^https:\/\/[a-z0-9.-]+$/.test(origin) || !URL.canParse(origin) ||
      !/^[a-f0-9]{64}$/i.test(env.CART_SECRET??"")) return false;
  const url=new URL(origin);
  if (url.origin!==origin || !z.hostname().safeParse(url.hostname).success ||
      !/\.[a-z]{2,}$/.test(url.hostname) || url.hostname.endsWith(".localhost")) return false;
  if (["evaluation","browser","fake","mock-http"].includes(env.ASSISTANT_MODE??"")) return false;
  const localOnly=/^(?:PW_|GUIDE_|CONVERSATION_|APPROVED_|HOLDOUT_PRIVATE_PATH$|Q4_PRODUCTS$|PGOPTIONS$|(?:TEST|MIGRATION|EVALUATION)_DATABASE_URL$)/;
  return !Object.keys(env).some(key=>localOnly.test(key) && env[key]);
}

export function simulationEnabled(env:NodeJS.ProcessEnv=process.env) {
  const local=/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(env.CART_ORIGIN??"");
  const harness=env.PW_CART_TEST==="1" && /^http:\/\/127\.0\.0\.1:321[01]$/.test(env.CART_ORIGIN??"");
  return !hostedRuntime(env) && (env.AI_ENABLED??"false")==="false" && env.ASSISTANT_MODE==="fake" &&
    local && (env.NODE_ENV==="development" || env.NODE_ENV==="test" || harness);
}
