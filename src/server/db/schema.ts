import { sql } from "drizzle-orm";
import {
  type AnyPgColumn, bigint, boolean, char, check, date, foreignKey, index,
  integer, jsonb, numeric, pgTable, text, timestamp, unique, uniqueIndex, uuid,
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
