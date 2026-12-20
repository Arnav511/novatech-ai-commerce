import { z } from "zod";
import { dictionary, optionRules } from "./catalog";
import { emptySearch, searchSchema, type Context, type Search } from "./assistant";
import { meaning } from "./guide-language";
import { evidence } from "./shopping-intent";

// A1–A4. A delta describes only the explicit edits. Never accept a model's
// replacement context, product facts, tool call, owner, proof or approval.
export const keys = ["category", "purpose", "max", "min", "color", "connections", "layout", "switches",
  "backlight", "arrowKeys", "quietClicks", "weight", "dpi", "buttons", "handedness", "form",
  "microphone", "anc", "battery"] as const;
const change = z.strictObject({
  key: z.enum(keys), op: z.enum(["eq", "exclude", "lt", "lte", "gt", "gte", "drop"]),
  value: z.string().max(40), strength: z.enum(["required", "preferred"]), source: z.string().min(1).max(180),
});
export const intent = meaning.extend({
  intent: z.enum(["discover", "refine", "interest", "select", "inspect", "question", "compare", "read_cart", "add",
    "quantity", "variant", "correct_requirements", "correct_selection", "correct", "cancel", "negate", "ambiguous", "unsupported"]),
  changes: z.array(change).max(10), unresolved: z.boolean(), mention: z.string().min(2).max(80).nullable(),
  other: meaning.shape.position,
});
export type Interpretation = z.infer<typeof intent>;
export const privacyVersion = "screened-message-v1";

// Q2. Reject rather than partially redact. A screen cannot guarantee anonymity.
export function privateText(text: string) {
  const s = text.normalize("NFKC");
  return !s.trim() || s.length > 500 || /[\p{Cc}\p{Cf}@\\]|https?:|www\.|(?:\d[()\s.-]*){7}|[a-z0-9_=-]{24,}|[a-f0-9]{8}-[a-f0-9]{4}-/iu.test(s)
    || /\b(?:(?:sk|pk)-[\w-]+|authorization\b|bearer\b|secret\b|password\b|passcode\b|otp\b|api[ _-]?key\b|token\b|cookie\b|session\b|invite\b|cvv\b|credit card|debit card|upi\b|aadhaar|contact me|my name|my address|i live at|i am called|e-?mail|phone number|call me|ship to|deliver to|postal code|pin code)\b/i.test(s);
}

export function packet(message: string, c: Context) {
  if (privateText(message)) return;
  const rank = (sku?: string | null) => c.refs.indexOf(sku ?? "") + 1 || null;
  const cards = (c.terms ?? []).map((t, i) => ({ position: i + 1, name: t.name, sku: t.sku, colour: t.option, price: t.price }));
  const input = {
    message, requirements: c.search, unresolved: !!c.unresolved, cards,
    selected: rank(c.focus), inspected: rank(c.inspected), previous: rank(c.previous),
    pending: c.draft ? { position: rank(c.draft.target), quantity: c.draft.quantity } : null
  };
  // The search comes only from typed catalog values or the closed purpose set.
  // Screen even catalog labels in case a future import contains a secret.
  const contextText = [...c.search.keywords, ...c.search.conditions.flatMap(x => [x.code, ...x.values]),
  ...cards.flatMap(t => [t.name, t.sku, t.colour])];
  if (contextText.some(v => v && privateText(v))) return;
  return input;
}
export type Packet = NonNullable<ReturnType<typeof packet>>;

const groups = { keyboard: "keyboards", mouse: "mice", headphones: "headphones" };
export const purposes = new Set(["office", "coding", "programming", "gaming", "music", "commuting", "study", "meetings", "online", "classes"]);
export function applyChanges(c: Context, m: Interpretation, text: string): Search | undefined {
  if (m.unresolved || !m.changes.length) return;
  const category = m.changes.find(x => x.key === "category");
  const fresh = m.intent === "discover" && c.search.category && category && category.value !== c.search.category;
  const result = structuredClone(fresh ? emptySearch : c.search);
  const seen = new Set<string>();
  for (const { key, op, value, strength, source } of m.changes) {
    if (!text.toLowerCase().includes(source.toLowerCase()) || !source.trim() || seen.has(key)) return;
    seen.add(key);
    if (key === "category") {
      if (strength !== "required" || op !== "eq" || !Object.hasOwn(groups, value)) return;
      result.category = value as keyof typeof groups;
    } else if (key === "purpose") {
      if (strength !== "required" || (op !== "drop" && (op !== "eq" || !purposes.has(value)))) return;
      result.keywords = op === "drop" ? [] : m.intent === "refine" ? [...new Set([...result.keywords, value])] : [value];
    } else if (key === "max" || key === "min") {
      if (strength !== "required") return;
      if (op === "drop") { result[key] = null; continue; }
      if (!(key === "max" ? ["lt", "lte"] : ["gt", "gte"]).includes(op) || !/^\d{1,7}(\.\d\d?)?$/.test(value)) return;
      const digits = source.replaceAll(",", "").match(/\d+(?:\.\d+)?k?/gi);
      if (digits && !digits.some(x => Number(x.replace(/k$/i, "")) * (/k$/i.test(x) ? 1000 : 1) === Number(value))) return;
      result[key] = Number(value).toFixed(2);
      result[key === "max" ? "maxInclusive" : "minInclusive"] = op.endsWith("e");
    } else {
      result.conditions = result.conditions.filter(x => x.code !== key || (op !== "drop" && x.strength !== strength));
      if (op === "drop") continue;
      const rule = key === "color" ? optionRules.color : Object.values(dictionary).find(group => Object.hasOwn(group, key))?.[key];
      const values = key === "connections" && value === "wireless" ? ["Bluetooth", "receiver"] :
        key === "connections" && value === "wired" ? ["USB", "3.5mm"] : [value];
      if (!rule || (rule.kind === "number" ? !/^\d{1,8}$/.test(value) :
        !["eq", "exclude"].includes(op) || (rule.kind === "boolean" ? !["true", "false"].includes(value) :
          !values.every(v => rule.values?.includes(v))))) return;
      result.conditions.push({ code: key, strength, values, operator: values.length > 1 && op === "eq" ? "in" : op });
    }
  }
  if (!result.category || result.conditions.some(x => x.code !== "color" &&
    !Object.hasOwn(dictionary[groups[result.category!]], x.code))) return;
  const parsed = searchSchema.safeParse(result);
  return parsed.success ? parsed.data : undefined;
}

// This validates a proposed count only. It cannot establish write authority.
export function proposedCount(text: string, m: Interpretation, c: Context) {
  if (m.relation === "near" || /["“”‘’\x60]|\b(if|unless|provided|not|never|don't|dont|remove|clear|checkout|purchase|both|each|or|plus)\b/i.test(text)) return;
  const source = (m.mention ? text.replace(m.mention, "") : text).toLowerCase();
  const numbers = evidence(source.split(/[^a-z0-9]+/)).quantities;
  if (numbers.length > 1 || (numbers[0] ?? null) !== m.quantity) return;
  if (m.intent !== "add" && !c.draft && !c.focus) return;
  return { quantity: m.quantity ?? c.draft?.quantity ?? null };
}
