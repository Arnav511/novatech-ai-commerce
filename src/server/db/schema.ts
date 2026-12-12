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
