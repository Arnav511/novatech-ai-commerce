import { z } from "zod";

const connection = { kind: "set", values: ["USB", "Bluetooth", "receiver", "3.5mm"] };
const color = { kind: "choice", values: ["black","white","blue","red"] };
type Rule = { kind: string; values?: string[]; unit?: string; min?: number; optional?: boolean };
export const dictionary: Record<string, Record<string, Rule>> = {
  keyboards: {
    layout: {kind:"choice", values:["75%","full"]},
    switches: {kind:"choice", values:["linear","membrane"]},
    backlight: {kind:"boolean"}, connections: connection,
    arrowKeys: {kind:"boolean", optional:true},
  },
  mice: {
    weight: {kind:"number", unit:"g", min:1},
    dpi: {kind:"number", unit:"DPI", min:1},
    buttons: {kind:"number", min:0},
    handedness: {kind:"choice", values:["right","left","both"]},
    connections: connection,
    quietClicks: {kind:"boolean", optional:true},
  },
  headphones: {
    form: {kind:"choice", values:["on-ear","over-ear"]},
    microphone: {kind:"boolean"}, anc: {kind:"boolean"},
    battery: {kind:"number", unit:"h", min:1, optional:true}, connections: connection,
  },
};
export const optionRules = { color };

export function paise(price: string) {
  if (!/^\d{1,16}\.\d{2}$/.test(price)) throw new Error("Invalid INR precision");
  const amount = BigInt(price.replace(".", ""));
  if (amount <= 0n) throw new Error("Price must be positive");
  return amount;
}

const text = z.string().trim().min(1).max(500);
const specs = z.record(z.string(), z.unknown());
const code = z.string().regex(/^[A-Z0-9-]+$/);
const asset = z.strictObject({
  assetPath: z.literal("/products/placeholder.svg"), approved: z.literal(true),
  alt: text, rightsRef: z.literal("project-original-placeholder"),
});
const input = z.array(z.strictObject({
  key: code, category: text, name: text, model: text, brand: text, synthetic: z.literal(true),
  source: text, reviewedOn: z.iso.date(), description: text, functionText: text,
  useCases: z.array(text).min(1), specs,
  images: z.array(asset).min(1).max(12),
  variants: z.array(z.strictObject({
    sku: code, price: z.string(), stock: z.int().min(0).max(2147483647),
    currency: z.literal("INR"), active: z.boolean(), specs, images:z.array(asset).max(12).optional(),
  })).min(1),
})).min(1);

function checkFacts(key: string, values: Record<string,unknown>, rules: Record<string,Rule>) {
  for (const field of new Set([...Object.keys(values), ...Object.keys(rules)])) {
    const rule = rules[field];
    const v = values[field];
    if (rule?.optional && !Object.hasOwn(values, field)) continue;
    if (rule?.optional && (v === "unknown" || v === "inapplicable")) continue;
    const allowed = (value: unknown) => typeof value === "string" && rule.values?.includes(value);
    const valid = rule?.kind === "boolean" ? typeof v === "boolean"
      : rule?.kind === "number" ? typeof v === "number" && Number.isSafeInteger(v) && v >= (rule.min ?? 0)
      : rule?.kind === "choice" ? allowed(v)
      : rule?.kind === "set" && Array.isArray(v) && v.length && v.every(allowed) && new Set(v).size === v.length;
    if (!valid) throw new Error(`${key}: invalid specification ${field}`);
  }
}

export function parseCatalog(raw: unknown) {
  const keys = new Set<string>();
  const skus = new Set<string>();
  return input.parse(raw).map(p => {
    if (keys.has(p.key) || !Object.hasOwn(dictionary,p.category)) throw new Error(`${p.key}: duplicate key or unknown category`);
    keys.add(p.key);
    checkFacts(p.key,p.specs,dictionary[p.category]);
    if (!p.variants.some(v => v.active)) throw new Error(`${p.key}: missing active variant`);
    const combinations = new Set<string>();
    return {...p, variants: p.variants.map(v => {
      checkFacts(v.sku,v.specs,optionRules);
      const optionKey = JSON.stringify(Object.entries(v.specs).sort());
      if (skus.has(v.sku) || combinations.has(optionKey)) throw new Error(`${v.sku}: duplicate SKU or options`);
      skus.add(v.sku);
      combinations.add(optionKey);
      let pricePaise: bigint;
      try { pricePaise = paise(v.price); } catch { throw new Error(`${v.sku}: invalid price`); }
      return {...v, optionKey, pricePaise};
    })};
  });
}
