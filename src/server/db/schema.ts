import { sql } from "drizzle-orm";
import {
  type AnyPgColumn, bigint, boolean, char, check, date, foreignKey, index,
  integer, jsonb, numeric, pgTable, text, timestamp, unique, uniqueIndex, uuid, customType, primaryKey,
} from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey();

export const categories = pgTable("category", {
  id: id(),
  parentId: uuid("parent_id").references((): AnyPgColumn => categories.id),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
}, t => [
  index("category_parent").on(t.parentId),
  check("not_self", sql`${t.parentId} <> ${t.id}`),
]);

export const definitions = pgTable("definition", {
  id: id(),
  categoryId: uuid("category_id").notNull().references(() => categories.id),
  code: text("code").notNull(),
  label: text("label").notNull(),
  scope: text("scope").notNull(),
  kind: text("kind").notNull(),
  unit: text("unit"),
  required: boolean("required").notNull(),
  filterable: boolean("filterable").notNull(),
  rules: jsonb("rules").notNull(),
}, t => [
  unique().on(t.categoryId, t.code),
  check("fact_scope", sql`${t.scope} in ('product','variant')`),
  check("fact_kind", sql`${t.kind} in ('number','boolean','choice','text','set')`),
]);

export const products = pgTable("product", {
  id: id(),
  categoryId: uuid("category_id").notNull().references(() => categories.id),
  brand: text("brand").notNull(),
  model: text("model").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  functionText: text("function_text").notNull(),
  useCases: text("use_cases").array().notNull(),
  synthetic: boolean("synthetic").notNull(),
  source: text("source").notNull(),
  reviewedOn: date("reviewed_on").notNull(),
  status: text("status").notNull(),
  updatedAt: timestamp("updated_at", {withTimezone:true}).defaultNow().notNull(),
}, t => [
  index("category_listing").on(t.categoryId, t.status, t.id),
  check("product_status", sql`${t.status} in ('draft','published','retired')`),
  check("has_uses", sql`cardinality(${t.useCases}) > 0`),
]);

const productRef = () => uuid("product_id").notNull().references(() => products.id);
export const variants = pgTable("variant", {
  id: id(),
  productId: productRef(),
  sku: text("sku").notNull().unique(),
  optionKey: text("option_key").notNull(),
  pricePaise: bigint("price_paise", {mode:"bigint"}).notNull(),
  currency: char("currency", {length:3}).notNull(),
  stock: integer("stock").notNull(),
  active: boolean("active").notNull(),
  revision: bigint("revision", {mode:"bigint"}).notNull().default(sql`1`),
}, t => [
  unique().on(t.productId, t.id),
  unique().on(t.productId, t.optionKey),
  index("variant_listing").on(t.productId, t.active, t.pricePaise),
  check("valid_sku", sql`${t.sku} ~ '^[A-Z0-9-]+$'`),
  check("valid_terms", sql`${t.pricePaise} > 0 and ${t.currency}='INR' and ${t.stock} >= 0 and ${t.revision} > 0`),
]);

export const facts = pgTable("fact", {
  id: id(),
  productId: productRef(),
  variantId: uuid("variant_id"),
  definitionId: uuid("definition_id").notNull().references(() => definitions.id),
  state: text("state").notNull(),
  numberValue: numeric("number_value"),
  boolValue: boolean("bool_value"),
  textValue: text("text_value"),
  setValue: text("set_value").array(),
}, t => [
  foreignKey({columns:[t.productId,t.variantId], foreignColumns:[variants.productId,variants.id]}),
  uniqueIndex("shared_fact").on(t.productId,t.definitionId).where(sql`${t.variantId} is null`),
  uniqueIndex("option_fact").on(t.variantId,t.definitionId).where(sql`${t.variantId} is not null`),
  index("numeric_facet").on(t.definitionId,t.numberValue),
  index("text_facet").on(t.definitionId,t.textValue),
  check("typed_value", sql`${t.state} in ('known','unknown','inapplicable') and
    num_nonnulls(${t.numberValue},${t.boolValue},${t.textValue},${t.setValue}) =
    case when ${t.state}='known' then 1 else 0 end`),
]);

export const media = pgTable("media", {
  id: id(),
  productId: productRef(),
  variantId: uuid("variant_id"),
  assetPath: text("asset_path").notNull(),
  alt: text("alt").notNull(),
  position: integer("position").notNull(),
  rightsRef: text("rights_ref").notNull(),
  approved: boolean("approved").notNull(),
}, t => [
  foreignKey({columns:[t.productId,t.variantId], foreignColumns:[variants.productId,variants.id]}),
  uniqueIndex("shared_media").on(t.productId,t.position).where(sql`${t.variantId} is null`),
  uniqueIndex("option_media").on(t.variantId,t.position).where(sql`${t.variantId} is not null`),
  check("valid_media", sql`${t.position} >= 0 and length(trim(${t.alt})) > 0`),
]);

const digest = customType<{data:Buffer}>({ dataType: () => "bytea" });
const instant = (name:string) => timestamp(name, {withTimezone:true}).notNull();

export const guests = pgTable("guest", {
  id: id().defaultRandom(),
  tokenDigest: digest("token_digest").notNull().unique(),
  createdAt: instant("created_at").defaultNow(),
  lastActiveAt: instant("last_active_at").defaultNow(),
  expiresAt: instant("expires_at").default(sql`now() + interval '720 hours'`),
}, t => [
  index("guest_expiry").on(t.expiresAt),
  index("guest_creation").on(t.createdAt),
  check("guest_lifetime", sql`${t.expiresAt} = ${t.lastActiveAt} + interval '720 hours'`),
  check("guest_digest_length", sql`octet_length(${t.tokenDigest}) = 32`),
]);

export const carts = pgTable("cart", {
  id: id().defaultRandom(),
  guestId: uuid("guest_id").notNull().unique().references(()=>guests.id, {onDelete:"cascade"}),
  revision: bigint("revision",{mode:"bigint"}).notNull().default(sql`0`),
  updatedAt: instant("updated_at").defaultNow(),
}, t=>[check("cart_revision",sql`${t.revision} >= 0`)]);

const cartRef = () => uuid("cart_id").notNull().references(()=>carts.id, {onDelete:"cascade"});
export const items = pgTable("item", {
  cartId: cartRef(),
  variantId: uuid("variant_id").notNull().references(()=>variants.id),
  quantity: integer("quantity").notNull(),
  seenPricePaise: bigint("seen_price_paise",{mode:"bigint"}).notNull(),
  seenRevision: bigint("seen_revision",{mode:"bigint"}).notNull(),
}, t=>[
  primaryKey({columns:[t.cartId,t.variantId]}),
  index("item_variant").on(t.variantId),
  check("item_terms",sql`${t.quantity} > 0 and ${t.seenPricePaise} > 0 and ${t.seenRevision} > 0`),
]);

export const receipts = pgTable("receipt", {
  id: id().defaultRandom(),
  authorizationId:uuid("authorization_id").unique().references(()=>authorizations.id,{onDelete:"set null"}),
  cartId: cartRef(),
  requestKey: uuid("request_key").notNull(),
  requestMac: digest("request_mac").notNull(),
  kind: text("kind").notNull(),
  outcome: jsonb("outcome").notNull(),
  committedRevision: bigint("committed_revision",{mode:"bigint"}).notNull(),
  createdAt: instant("created_at").defaultNow(),
}, t=>[
  unique("cart_operation").on(t.cartId,t.requestKey),
  index("receipt_creation").on(t.createdAt),
  check("receipt_kind",sql`${t.kind} in ('add','set','remove','clear','touch')`),
  check("receipt_integrity",sql`${t.committedRevision} >= 0 and octet_length(${t.requestMac}) = 32`),
]);

const optionalTime = (name:string) => timestamp(name,{withTimezone:true});
const units = (name:string) => bigint(name,{mode:"bigint"}).notNull();

export const invites = pgTable("invite", {
  id:id().defaultRandom(),
  codeDigest:digest("code_digest").notNull().unique(),
  role:text("role").notNull(),
  expiresAt:instant("expires_at"),
  redeemedAt:optionalTime("redeemed_at"),
  revokedAt:optionalTime("revoked_at"),
}, t=>[
  index("invite_expiry").on(t.expiresAt),
  check("invite_valid",sql`octet_length(${t.codeDigest})=32 and ${t.role} in ('owner','tester','judge')`),
]);

export const sessions = pgTable("session", {
  id:id().defaultRandom(),
  inviteId:uuid("invite_id").notNull().unique().references(()=>invites.id,{onDelete:"cascade"}),
  guestId:uuid("guest_id").notNull().references(()=>guests.id,{onDelete:"cascade"}),
  secretDigest:digest("secret_digest").notNull().unique(),
  expiresAt:instant("expires_at"),
  revokedAt:optionalTime("revoked_at"),
}, t=>[
  index("session_expiry").on(t.expiresAt), index("session_guest").on(t.guestId),
  check("session_digest",sql`octet_length(${t.secretDigest})=32`),
]);

export const turns = pgTable("turn", {
  id:id().defaultRandom(),
  sessionId:uuid("session_id").notNull().references(()=>sessions.id,{onDelete:"cascade"}),
  requestKey:uuid("request_key").notNull(),
  inputMac:digest("input_mac").notNull(),
  context:jsonb("context"),
  state:text("state").notNull(),
  result:jsonb("result"),
  createdAt:instant("created_at").defaultNow(),
  expiresAt:instant("expires_at"),
}, t=>[
  unique("session_key").on(t.sessionId,t.requestKey),
  uniqueIndex("one_active_turn").on(t.sessionId).where(sql`${t.state}='pending'`),
  index("turn_expiry").on(t.expiresAt),
  check("turn_valid",sql`octet_length(${t.inputMac})=32 and ${t.state} in ('pending','done','failed','reset')`),
]);

export const authorizations=pgTable("authorization",{
  id:id().defaultRandom(),
  turnId:uuid("turn_id").notNull().unique().references(()=>turns.id,{onDelete:"cascade"}),
  cartId:cartRef(),
  variantId:uuid("variant_id").notNull().references(()=>variants.id),
  sku:text("sku").notNull(),
  quantity:integer("quantity").notNull(),
  stock:integer("stock").notNull(),
  pricePaise:bigint("price_paise",{mode:"bigint"}).notNull(),
  skuRevision:bigint("sku_revision",{mode:"bigint"}).notNull(),
  cartRevision:bigint("cart_revision",{mode:"bigint"}).notNull(),
  mode:text("mode").notNull(),
  state:text("state").notNull(),
  proofMac:digest("proof_mac").notNull(),
  expiresAt:instant("expires_at"),
  usedAt:optionalTime("used_at"),
},t=>[
  index("action_cart_state").on(t.cartId,t.state),
  index("action_variant").on(t.variantId),index("action_expiry").on(t.expiresAt),
  check("action_terms",sql`${t.quantity}>0 and ${t.stock}>=${t.quantity} and ${t.pricePaise}>0
    and ${t.skuRevision}>0 and ${t.cartRevision}>=0 and octet_length(${t.proofMac})=32`),
  check("action_state",sql`${t.mode} in ('direct','confirmed') and ${t.state} in ('pending','granted','used','canceled','expired')
    and (${t.state}='used')=(${t.usedAt} is not null) and (${t.mode}='confirmed' or ${t.state} in ('granted','used'))`),
]);

// One operator-controlled campaign per ledger. A fresh database starts disarmed.
export const campaign = pgTable("provider_campaign", {
  singleton:boolean("singleton").primaryKey().default(true),
  ledgerId:uuid("ledger_id").notNull().defaultRandom(),
  activation:uuid("activation"),
}, t=>[check("one_campaign",sql`${t.singleton}`)]);

export const evaluations = pgTable("evaluation_case", {
  candidate:text("candidate").notNull(),
  run:integer("run").notNull(),
  caseId:text("case_id").notNull(),
  status:text("status").notNull(),
  report:jsonb("report"),
}, t=>[
  primaryKey({columns:[t.candidate,t.run,t.caseId]}),
  check("case_state",sql`${t.run} between 0 and 3 and ${t.status} in ('started','failed','done')`),
]);

export const usage = pgTable("usage", {
  id:id().defaultRandom(),
  turnId:uuid("turn_id").references(()=>turns.id,{onDelete:"set null"}),
  attempt:integer("attempt").notNull(),
  model:text("model").notNull(),
  rateVersion:text("rate_version").notNull(),
  simulated:boolean("simulated").notNull(),
  inputTokens:integer("input_tokens").notNull(),
  cachedTokens:integer("cached_tokens").notNull().default(0),
  outputTokens:integer("output_tokens").notNull(),
  reservedMicro:units("reserved_micro"),
  billedMicro:bigint("billed_micro",{mode:"bigint"}),
  status:text("status").notNull(),
  createdAt:instant("created_at").defaultNow(),
}, t=>[
  unique("turn_attempt").on(t.turnId,t.attempt),
  index("usage_status").on(t.status,t.createdAt),
  check("usage_valid",sql`${t.attempt} between 1 and 3 and ${t.inputTokens} between 0 and 4000
    and ${t.cachedTokens} between 0 and ${t.inputTokens}
    and ${t.outputTokens} between 0 and 500 and ${t.reservedMicro}>0 and
    ((${t.status} in ('held','uncertain') and ${t.billedMicro} is null) or
    (${t.status}='settled' and ${t.billedMicro} is not null and ${t.billedMicro} between 0 and ${t.reservedMicro}))`),
]);

// D7/Q5. Original usage and reservation links remain immutable during reconciliation.
export const resolutions=pgTable("usage_resolution",{
  id:id(), usageId:uuid("usage_id").notNull().references(()=>usage.id),
  method:text("method").notNull(),evidence:char("evidence_sha256",{length:64}).notNull().unique(),
  previous:bigint("previous_micro",{mode:"bigint"}),accounted:units("accounted_micro"),
  input:integer("input_tokens"),cached:integer("cached_tokens"),output:integer("output_tokens"),
  createdAt:instant("created_at").defaultNow(),
},t=>[
  unique("resolution_method").on(t.usageId,t.method),
  check("resolution_valid",sql`${t.evidence} ~ '^[a-f0-9]{64}$' and ${t.accounted}>=0 and
    (${t.previous} is null or ${t.previous}>=${t.accounted}) and
    ((${t.method}='maximum' and ${t.previous} is null and ${t.accounted}>0 and
       ${t.input} is null and ${t.output} is null and ${t.cached} is null) or
     (${t.method}='verified' and ${t.input} is not null and ${t.cached} is not null and ${t.output} is not null
       and ${t.input} between 1 and 4000 and ${t.output} between 0 and 500 and ${t.cached} between 0 and ${t.input}))`),
]);

export const buckets = pgTable("bucket", {
  id:id().defaultRandom(),
  scope:text("scope").notNull(),
  subjectDigest:digest("subject_digest").notNull(),
  windowStart:instant("window_start"),
  windowEnd:instant("window_end"),
  limitUnits:units("limit_units"),
  usedUnits:units("used_units").default(sql`0`),
  heldUnits:units("held_units").default(sql`0`),
}, t=>[
  unique("quota_window").on(t.scope,t.subjectDigest,t.windowStart),
  index("bucket_expiry").on(t.windowEnd),
  check("bucket_balance",sql`${t.windowStart}<${t.windowEnd} and ${t.limitUnits}>0 and ${t.usedUnits}>=0
    and ${t.heldUnits}>=0 and ${t.usedUnits}+${t.heldUnits}<=${t.limitUnits}`),
]);

export const holds = pgTable("hold", {
  usageId:uuid("usage_id").notNull().references(()=>usage.id),
  bucketId:uuid("bucket_id").notNull().references(()=>buckets.id),
  amountMicro:units("amount_micro"),
}, t=>[
  primaryKey({columns:[t.usageId,t.bucketId]}),
  index("hold_bucket").on(t.bucketId),
  check("positive_hold",sql`${t.amountMicro}>0`),
]);
