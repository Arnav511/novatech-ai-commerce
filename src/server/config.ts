import "server-only";
import { z } from "zod";

const config = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]),
  // Paid access stays closed throughout M1.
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
