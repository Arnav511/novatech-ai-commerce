
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, expect, test, vi } from "vitest";

import type { Interpretation } from "@/domain/guide-semantics";
import { examples } from "./diagnostics";
import { start, close, withShopper } from "./offline";

vi.mock("server-only", () => ({}));

beforeAll(async () => {
    vi.stubEnv("CART_SECRET", randomBytes(32).toString("hex"));
    await start();
});

afterAll(async () => {
    await close();
    vi.unstubAllEnvs();
});

type ProbeCase = {
    name: string;
    overrides: Partial<Interpretation>;
    expected: "matches" | "clarify";
};

const cases: ProbeCase[] = [
    {
        name: "Baseline selection",
        overrides: {},
        expected: "matches",
    },
    {
        name: "Redundant current relation",
        overrides: {
            relation: "current",
        },
        expected: "matches",
    },
    {
        name: "Descriptive mention: runner-up",
        overrides: {
            mention: "runner-up",
        },
        expected: "matches",
    },
    {
        name: "Descriptive mention: my pick",
        overrides: {
            mention: "my pick",
        },
        expected: "clarify",
    },
    {
        name: "Position combined with last relation",
        overrides: {
            relation: "last",
        },
        expected: "clarify",
    },
    {
        name: "Unexpected quantity",
        overrides: {
            quantity: 1,
        },
        expected: "clarify",
    },
    {
        name: "Conflicting colour attribute",
        overrides: {
            attribute: "black",
        },
        expected: "clarify",
    },
    {
        name: "Conflicting ordinal mention and position",
        overrides: {
            position: 1,
            mention: "runner-up",
        },
        expected: "clarify",
    },
];

test.each(cases)("$name", async ({ name, overrides, expected }) => {
    const interpretation: Interpretation = {
        ...examples[1][1],
        ...overrides,
    };

    await withShopper(
        async (_, say) => {
            const discovery = await say(examples[0][0]);

            expect(discovery.reply?.kind).toBe("matches");

            expect(discovery.context?.refs).toEqual([
                "KB-SIGNAL",
                "KB-BLUE",
            ]);

            const result = await say(examples[1][0]);

            console.log(
                JSON.stringify(
                    {
                        test: name,
                        overrides,
                        expected,
                        actual: result.reply?.kind,
                        products: result.reply?.products.map((p) => p.sku),
                        focus: result.context?.focus ?? null,
                        error: result.error ?? null,
                        cartRevision: result.cart.revision,
                        generations: result.generations,
                    },
                    null,
                    2
                )
            );

            expect(result.generations).toBe(1);
            expect(result.reply?.kind).toBe(expected);
            expect(result.cart.revision).toBe("0");

            if (expected === "matches") {
                expect(result.context?.focus).toBe("KB-BLUE");
                expect(result.reply?.products.map((p) => p.sku)).toEqual([
                    "KB-BLUE",
                ]);
            } else {
                expect(result.context?.focus).toBeUndefined();
                expect(result.reply?.products).toEqual([]);
            }
        },
        (input) => {
            if (input.message === examples[0][0]) {
                return examples[0][1];
            }

            return interpretation;
        }
    );
});
