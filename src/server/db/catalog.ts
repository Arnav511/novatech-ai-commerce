import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "./connection";
import { categories, definitions, facts, media, products, variants } from "./schema";

const filter = z.strictObject({
  purpose: z.string().max(60).optional(),
  category: z.string().max(80).optional(),
  minPaise: z.bigint().nonnegative().optional(),
  maxPaise: z.bigint().nonnegative().optional(),
  inStock: z.boolean().optional(),
  facets: z.record(z.string().max(50), z.array(z.union([
    z.string().max(80), z.boolean(), z.number(),
  ])).min(1).max(20)).optional(),
  sort: z.enum(["priceAsc","priceDesc","nameAsc","nameDesc"]).optional(),
});

export function catalog(db: Database) {
  return {
    categories: () => db.select().from(categories).where(eq(categories.active,true)).orderBy(categories.slug),
    definitions: (categoryId: string) => db.select().from(definitions)
      .where(eq(definitions.categoryId,z.uuid().parse(categoryId))).orderBy(definitions.code),
    async detail(productId: string) {
      const id = z.uuid().parse(productId);
      const [product] = await db.select({product:products}).from(products)
        .innerJoin(categories,eq(categories.id,products.categoryId))
        .where(and(eq(products.id,id),eq(products.status,"published"),eq(categories.active,true)));
      if (!product) return null;
      const options = await db.select().from(variants)
        .where(and(eq(variants.productId,id),eq(variants.active,true))).orderBy(variants.sku);
      const gallery = await db.select().from(media)
        .where(and(eq(media.productId,id),eq(media.approved,true))).orderBy(media.position);
      const specifications = await db.select({code:definitions.code,unit:definitions.unit,value:facts})
        .from(facts).innerJoin(definitions,eq(facts.definitionId,definitions.id))
        .where(eq(facts.productId,id)).orderBy(definitions.code);
      return {...product.product, options, gallery, specifications};
    },
    async list(input: z.input<typeof filter> = {}) {
      const {category,minPaise,maxPaise,inStock,facets,sort} = filter.parse(input);
      if (minPaise !== undefined && maxPaise !== undefined && minPaise > maxPaise) {
        throw new Error("Invalid price range");
      }
      const predicates = [eq(products.status,"published"),eq(variants.active,true),eq(categories.active,true)];
      if (input.purpose) predicates.push(sql`${input.purpose} = any(${products.useCases})`);
      if (category) predicates.push(sql`${products.categoryId} in (
        with recursive tree as (
          select id from category where slug = ${category} and active
          union select c.id from category c join tree on c.parent_id = tree.id where c.active
        ) select id from tree)`);
      if (inStock) predicates.push(sql`${variants.stock} > 0`);
      if (minPaise !== undefined) predicates.push(sql`${variants.pricePaise} >= ${minPaise}`);
      if (maxPaise !== undefined) predicates.push(sql`${variants.pricePaise} <= ${maxPaise}`);
      for (const [code, values] of Object.entries(facets ?? {})) {
        const alternatives = values.map(v => typeof v === "boolean" ? sql`f.bool_value = ${v}`
          : typeof v === "number" ? sql`f.number_value = ${v}`
          : sql`(f.text_value = ${v} or ${v} = any(f.set_value))`);
        predicates.push(sql`exists (select 1 from fact f join definition d on f.definition_id=d.id
          where f.product_id=${products.id} and (f.variant_id is null or f.variant_id=${variants.id})
          and d.filterable and d.code=${code} and f.state='known'
          and (${sql.join(alternatives,sql` or `)}))`);
      }
      const rows = await db.select({id:products.id,name:products.name,synthetic:products.synthetic,
        sku:variants.sku,pricePaise:variants.pricePaise,currency:variants.currency,stock:variants.stock,
        image:media.assetPath,alt:media.alt}).from(products)
        .innerJoin(variants,eq(variants.productId,products.id))
        .innerJoin(categories,eq(categories.id,products.categoryId))
        .innerJoin(media,and(eq(media.productId,products.id),sql`${media.variantId} is null`,
          eq(media.position,0),eq(media.approved,true)))
        .where(and(...predicates)).orderBy(asc(sql`${variants.stock} = 0`),variants.pricePaise,variants.sku);
      // At M2 scale the first qualifying row per product is its display SKU.
      const cards = new Map<string, typeof rows[number]>();
      for (const row of rows) if (!cards.has(row.id)) cards.set(row.id,row);
      return [...cards.values()].sort((a,b) => {
        const price = a.pricePaise === b.pricePaise ? 0 : a.pricePaise < b.pricePaise ? -1 : 1;
        const order = sort?.startsWith("name") ? a.name.localeCompare(b.name,"en-IN") : price;
        return Number(!a.stock)-Number(!b.stock) || (sort?.endsWith("Desc") ? -order : order) || a.id.localeCompare(b.id);
      });
    },
  };
}
