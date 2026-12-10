import "server-only";
import { createHash } from "node:crypto";
import { stat } from "node:fs/promises";
import { eq, sql } from "drizzle-orm";
import { dictionary, optionRules, parseCatalog } from "../domain/catalog";
import type { Database } from "../server/db/connection";
import { categories, definitions, products, variants, media, facts } from "../server/db/schema";

// Source keys stay stable across editorial changes and clean imports.
function id(...parts: string[]) {
  const h = createHash("sha256").update(JSON.stringify(parts)).digest("hex");
  return `${h.slice(0,8)}-${h.slice(8,12)}-8${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;
}

export async function publish(db: Database, raw: unknown) {
  const batch = parseCatalog(raw);
  const file = await stat("public/products/placeholder.svg");
  if (!file.isFile() || !file.size || file.size > 65536) throw new Error("Invalid placeholder");
  await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(651203)`);
    const root = id("electronics");
    await tx.insert(categories).values({id:root,slug:"electronics",name:"Electronics"}).onConflictDoNothing();
    for (const [slug,rules] of Object.entries(dictionary)) {
      const categoryId = id(slug);
      await tx.insert(categories).values({id:categoryId,parentId:root,slug,
        name:slug[0].toUpperCase()+slug.slice(1)}).onConflictDoNothing();
      for (const [code,rule] of Object.entries({...rules,...optionRules} as typeof rules)) {
        await tx.insert(definitions).values({
          id:id(slug,code),categoryId,code,label:code,kind:rule.kind,unit:rule.unit,
          required:!rule.optional,filterable:true,rules:rule,
          scope:Object.hasOwn(optionRules,code) ? "variant":"product",
        }).onConflictDoNothing();
      }
    }

    for (const {key,category,images,specs,variants:options,...fields} of batch) {
      const productId = id("product",key);
      const row = {...fields,categoryId:id(category),status:"published"};
      const [previous] = await tx.select().from(products).where(eq(products.id,productId));
      if (previous && previous.categoryId !== row.categoryId) throw new Error(`${key}: category change`);
      if (!previous || Object.entries(row).some(([k,v]) =>
        JSON.stringify(previous[k as keyof typeof previous]) !== JSON.stringify(v))) {
        await tx.insert(products).values({id:productId,...row})
          .onConflictDoUpdate({target:products.id,set:{...row,updatedAt:new Date()}});
      }
      // Shared facts and gallery are authoritative for each supplied product.
      const storeFacts = async (values: Record<string,unknown>, variantId: string|null) => {
        for (const [code,value] of Object.entries(values)) {
          const absent = value === "unknown" || value === "inapplicable";
          const data = {
            state:absent ? String(value) : "known",
            numberValue:typeof value === "number" ? String(value):null,
            boolValue:typeof value === "boolean" ? value:null,
            textValue:!absent && typeof value === "string" ? value:null,
            setValue:Array.isArray(value) ? [...value].sort():null,
          };
          await tx.insert(facts).values({id:id(variantId ?? productId,code),productId,
            variantId,definitionId:id(category,code),...data})
            .onConflictDoUpdate({target:facts.id,set:data});
        }
      };
      await storeFacts(specs,null);
      await tx.delete(media).where(sql`${media.productId}=${productId} and ${media.variantId} is null`);
      await tx.insert(media).values(images.map((image,position) => ({
        ...image,productId,position,id:id(productId,"media",String(position)),
      })));
      for (const {sku,optionKey,stock,currency,active,pricePaise,specs} of options) {
        const variantId = id("sku",sku);
        const [old] = await tx.select().from(variants).where(eq(variants.id,variantId)).for("update");
        if (old && (old.productId !== productId || old.optionKey !== optionKey)) {
          throw new Error(`${sku}: identity change`);
        }
        const terms = {stock,currency,active,pricePaise};
        if (!old) await tx.insert(variants).values({id:variantId,productId,sku,optionKey,...terms});
        else if (old.stock !== stock || old.pricePaise !== pricePaise || old.active !== active) {
          await tx.update(variants).set({...terms,revision:old.revision+1n}).where(eq(variants.id,variantId));
        }
        await storeFacts(specs,variantId);
      }
    }
  });
}
