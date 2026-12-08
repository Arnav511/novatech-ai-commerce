import { test, expect } from "vitest";
import { Client } from "pg";

test("isolated PostgreSQL accepts a parameterized query", async () => {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "");
  expect(url.protocol).toBe("postgresql:");
  expect(url.hostname).toBe("127.0.0.1");
  expect(url.pathname).toBe("/shopping_test");
  expect(url.search).toBe("");
  const client = new Client({ connectionString: url.href, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    const result = await client.query("SELECT $1::int AS value", [42]);
    expect(result.rows).toEqual([{ value: 42 }]);
  } finally {
    await client.end();
  }
});
