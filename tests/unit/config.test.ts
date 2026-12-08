import { expect, test, vi } from "vitest";
import { readConfig } from "../../src/server/config";

vi.mock("server-only", () => ({}));

test("M1 runs without credentials and rejects paid mode", () => {
  try {
    vi.stubEnv("AI_ENABLED", undefined);
    expect(readConfig().AI_ENABLED).toBe("false");
    vi.stubEnv("AI_ENABLED", "true");
    expect(readConfig).toThrow("Invalid server configuration");
  } finally {
    vi.unstubAllEnvs();
  }
});
