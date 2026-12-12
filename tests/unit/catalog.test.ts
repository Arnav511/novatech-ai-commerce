import { test, expect, vi } from "vitest";
import { six } from "../../catalog/six";
import { parseCatalog, paise } from "../../src/domain/catalog";
import { localTarget } from "../../src/server/db/connection";

vi.mock("server-only", () => ({}));

test("C2–C5 stable options and exact paise", () => {
  expect(parseCatalog(six)).toHaveLength(6);
  expect(paise("1299.50") * 2n).toBe(259900n);
  for (const price of ["0.00","1.001","-2.00","NaN"]) expect(() => paise(price)).toThrow();
});

test.each([
  (p: typeof six) => { p[0].name = " "; },
  (p: typeof six) => { p[2].specs.weight = "60g"; },
  (p: typeof six) => { p[1].specs.dpi = 1200; },
  (p: typeof six) => { p[0].variants[1].specs.color = "blue"; },
  (p: typeof six) => { p[1].variants[0].sku = "KB-BLUE"; },
  (p: typeof six) => { p[0].variants[0].stock = 1.5; },
  (p: typeof six) => { p[0].images[0].approved = false; },
  (p: typeof six) => { p[0].images[0].assetPath = "../unsafe"; },
])("C3–C6 rejects invalid fixture %#", mutate => {
  const copy = structuredClone(six);
  mutate(copy);
  expect(() => parseCatalog(copy)).toThrow();
});

test("Q1 test connections never fall back to dev or allow URL overrides", () => {
  const url = "postgresql://tester@127.0.0.1:5432/shopping_test";
  const env = { ...process.env, DATABASE_URL: url.replace("_test","_dev") };
  expect(localTarget("test",{...env,TEST_DATABASE_URL:url}).database).toBe("shopping_test");
  for (const bad of [undefined,env.DATABASE_URL,url+"?host=remote",url.replace("127.0.0.1","remote")]) {
    expect(() => localTarget("test",{...env,TEST_DATABASE_URL:bad})).toThrow();
  }
  expect(() => localTarget("dev",{...env,DATABASE_URL:url})).toThrow();
  const browserEnv={...env,TEST_DATABASE_URL:url,PW_CART_TEST:"1",CART_ORIGIN:"http://127.0.0.1:3210"};
  expect(localTarget("browser",browserEnv).database).toBe("shopping_test");
  expect(()=>localTarget("browser",{...browserEnv,TEST_DATABASE_URL:env.DATABASE_URL})).toThrow();
  expect(()=>localTarget("browser",{...browserEnv,CART_ORIGIN:"https://example.org"})).toThrow();
  expect(()=>localTarget("browser",{...browserEnv,PW_CART_TEST:undefined})).toThrow();
});
