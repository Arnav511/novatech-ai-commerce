import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "./connection";
import { categories, definitions, facts, media, products, variants } from "./schema";

const filter = z.strictObject({
  q: z.string().trim().max(160).optional(),
  purpose: z.string().max(60).optional(),
  category: z.string().max(80).optional(),
  minPaise: z.bigint().nonnegative().optional(),
  maxPaise: z.bigint().nonnegative().optional(),
  inStock: z.boolean().optional(),
  facets: z.record(z.string().max(50), z.array(z.union([
    z.string().max(80), z.boolean(), z.number(),
  ])).min(1).max(20)).optional(),
  sort: z.enum(["priceAsc","priceDesc","nameAsc","nameDesc","relevance"]).optional(),
});

export function catalog(db: Database) {
  return {
    categories: () => db.select().from(categories).where(eq(categories.active,true)).orderBy(categories.slug),
    definitions: (categoryId: string) => db.select().from(definitions)
      .where(eq(definitions.categoryId,z.uuid().parse(categoryId))).orderBy(definitions.code),
    async detail(productId: string) {
      const id = z.uuid().parse(productId);
      const [product] = await db.select({product:products,category:categories}).from(products)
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
      return {...product.product, category:product.category, options, gallery, specifications};
    },
    async list(input: z.input<typeof filter> = {}) {
      const {category,minPaise,maxPaise,inStock,facets,sort,q} = filter.parse(input);
      if (minPaise !== undefined && maxPaise !== undefined && minPaise > maxPaise) {
        throw new Error("Invalid price range");
      }
      const predicates = [eq(products.status,"published"),eq(variants.active,true),eq(categories.active,true)];
      const searchable = sql`lower(concat_ws(' ', ${products.name}, ${products.brand}, ${products.model},
        ${products.functionText}, array_to_string(${products.useCases}, ' ')))`;
      for (const word of q?.split(/\s+/).filter(Boolean) ?? []) {
        predicates.push(sql`strpos(${searchable}, lower(${word})) > 0`);
      }
      if (input.purpose) predicates.push(sql`${input.purpose} = any(${products.useCases})`);
      if (category) predicates.push(sql`${products.categoryId} in (
        with recursive tree as (
          select id from category where slug = ${category} and active
          union select c.id from category c join tree on c.parent_id = tree.id where c.active
        ) select id from tree)`);
      if (inStock) predicates.push(sql`${variants.stock} > 0`);
      if (inStock === false) predicates.push(eq(variants.stock,0));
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
      const rows = await db.select({id:products.id,name:products.name,model:products.model,
        colour:sql<string|null>`(select f.text_value from fact f join definition d on d.id=f.definition_id
          where f.variant_id=${variants.id} and d.code='color' and f.state='known' limit 1)`,
        synthetic:products.synthetic,
        category:categories.slug,categoryName:categories.name,description:products.description,
        summary:sql<string | null>`(select string_agg(coalesce(f.text_value, array_to_string(f.set_value, ' / '),
          f.number_value::text || coalesce(' ' || d.unit, '')), ' · ' order by d.code)
          from fact f join definition d on d.id=f.definition_id
          where f.product_id=${products.id} and f.variant_id is null and f.state='known'
          and d.code in ('layout','switches','connections','weight','form'))`,
        sku:variants.sku,pricePaise:variants.pricePaise,currency:variants.currency,stock:variants.stock,revision:variants.revision,
        image:media.assetPath,alt:media.alt}).from(products)
        .innerJoin(variants,eq(variants.productId,products.id))
        .innerJoin(categories,eq(categories.id,products.categoryId))
        .leftJoin(media,and(eq(media.productId,products.id),sql`${media.variantId} is null`,
          eq(media.position,0),eq(media.approved,true)))
        .where(and(...predicates)).orderBy(asc(sql`${variants.stock} = 0`),variants.pricePaise,variants.sku);
      // The first qualifying row is the lowest available match. Keep the rest for inspection.
      const cards = new Map<string, typeof rows[number] & {matchingSkus:string[];from:boolean}>();
      for (const row of rows) {
        const card = cards.get(row.id);
        if (card) {
          card.matchingSkus.push(row.sku);
          if (row.stock>0 && row.pricePaise!==card.pricePaise) card.from=true;
        }
        else cards.set(row.id,{...row, from:false, matchingSkus:[row.sku]});
      }
      const phrase = q?.trim().toLowerCase();
      const rank = (name:string) => name.toLowerCase() === phrase ? 2
        : phrase && name.toLowerCase().includes(phrase) ? 1 : 0;
      return [...cards.values()].sort((a,b) => {
        const price = a.pricePaise === b.pricePaise ? 0 : a.pricePaise < b.pricePaise ? -1 : 1;
        const order = sort === "relevance" ? rank(b.name)-rank(a.name)
          : sort?.startsWith("name") ? a.name.localeCompare(b.name,"en-IN") : price;
        return Number(!a.stock)-Number(!b.stock) || (sort?.endsWith("Desc") ? -order : order) || a.id.localeCompare(b.id);
      });
    },
  };
}
