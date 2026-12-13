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

export function simulationEnabled(env:NodeJS.ProcessEnv=process.env) {
  const local=/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(env.CART_ORIGIN??"");
  const harness=env.PW_CART_TEST==="1" && /^http:\/\/127\.0\.0\.1:321[01]$/.test(env.CART_ORIGIN??"");
  return !env.VERCEL && (env.AI_ENABLED??"false")==="false" && env.ASSISTANT_MODE==="fake" &&
    local && (env.NODE_ENV==="development" || env.NODE_ENV==="test" || harness);
}
