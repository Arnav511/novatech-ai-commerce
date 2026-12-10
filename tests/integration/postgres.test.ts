import { test, expect, vi } from "vitest";
import { Client } from "pg";
import { localTarget } from "../../src/server/db/connection";

vi.mock("server-only", () => ({}));

test("isolated PostgreSQL accepts a parameterized query", async () => {
  const client = new Client({ ...localTarget("test"), connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    const result = await client.query("SELECT $1::int AS value", [42]);
    expect(result.rows).toEqual([{ value: 42 }]);
  } finally {
    await client.end();
  }
});
