import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { assessLine, commandSchema, decimal, type CartView, type Command, type Mutation } from "@/domain/cart";
import type { Database } from "@/server/db/connection";
import { authorizations, carts, guests, items, receipts, variants, products, categories, media, facts, definitions } from "@/server/db/schema";
import { issueToken, mac, validToken } from "@/server/security/guest";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
export type Owner = {guestId:string;cartId:string;revision:bigint;expiresAt:Date};

export class CartError extends Error {
  constructor(public status:number, public code:string, message:string, public cart?:CartView) {
    super(message);
  }
}
function expired() {
  return new CartError(401,"SESSION","Cart session unavailable. Reopen the cart to reconnect and check cookies.");
}

async function lockOwner(tx:Transaction,token:string):Promise<Owner|null> {
  if (!validToken(token)) return null;
  const [guest]=await tx.select({id:guests.id}).from(guests)
    .where(eq(guests.tokenDigest,mac("identity",token))).for("update");
  if (!guest) return null;
  const [cart]=await tx.select().from(carts).where(eq(carts.guestId,guest.id)).for("update");
  const [live]=await tx.select({expiresAt:guests.expiresAt}).from(guests)
    .where(and(eq(guests.id,guest.id),sql`${guests.expiresAt} > clock_timestamp()`));
  if (!live || !cart) return null;
  return {guestId:guest.id,cartId:cart.id,revision:cart.revision,expiresAt:live.expiresAt};
}

export async function snapshot(tx:Transaction,owner:Owner):Promise<CartView> {
  const rows=await tx.select({
    productId:products.id, model:products.model, name:products.name, category:categories.slug, sku:variants.sku,
    price:variants.pricePaise, revision:variants.revision, stock:variants.stock,
    available:sql<boolean>`${products.status}='published' and ${variants.active} and ${categories.active}`,
    quantity:items.quantity, seen:items.seenPricePaise,
    option:facts.textValue, image:media.assetPath, alt:media.alt,
  }).from(items).innerJoin(variants,eq(variants.id,items.variantId))
    .innerJoin(products,eq(products.id,variants.productId)).innerJoin(categories,eq(categories.id,products.categoryId))
    .leftJoin(definitions,and(eq(definitions.categoryId,categories.id),eq(definitions.code,"color")))
    .leftJoin(facts,and(eq(facts.definitionId,definitions.id),eq(facts.variantId,variants.id)))
    .leftJoin(media,and(eq(media.productId,products.id),eq(media.position,0),eq(media.approved,true),sql`${media.variantId} is null`))
    .where(eq(items.cartId,owner.cartId)).orderBy(products.name,variants.sku);
  let subtotal=0n;
  let count=0;
  const lines=rows.map(({price,seen,revision,option,...row})=>{
    const terms=assessLine(row.quantity,row.stock,row.available,price,seen);
    if (terms.included) subtotal+=price*BigInt(row.quantity);
    count+=row.quantity;
    return {...row,...terms,option:option??row.sku,unitPrice:decimal(price),variantRevision:String(revision)};
  });
  return {revision:String(owner.revision),currency:"INR",expiresAt:owner.expiresAt.toISOString(),lines,count,subtotal:decimal(subtotal)};
}

async function changeLine(tx:Transaction,owner:Owner,command:Exclude<Command,{kind:"touch"|"clear"}>) {
  const {sku,product,line,where}=await lockSelection(tx,owner,command.sku);
  if (command.kind!=="add" && !line) throw new CartError(404,"LINE","This item is no longer in your cart.");
  if (command.kind==="remove") {
    await tx.delete(items).where(where);
    return;
  }
  // G1–G3. A colour replacement is one versioned, manual set operation.
  // Validate the destination and merged quantity before removing the source.
  if (command.kind==="set" && command.replaceWith) {
    const target=await lockSelection(tx,owner,command.replaceWith);
    if (target.product.id!==product.id || target.sku.id===sku.id || line?.quantity!==command.quantity) {
      throw new CartError(422,"OPTION","Select another colour of this product.",await snapshot(tx,owner));
    }
    await changeLine(tx,owner,{kind:"add",sku:command.replaceWith,quantity:line.quantity,
      key:command.key,expected:command.expected,seenPrice:command.seenPrice,seenVariantRevision:command.seenVariantRevision});
    await tx.delete(items).where(where);
    return;
  }
  if (product.status!=="published" || !product.active || !sku.active) {
    throw new CartError(422,"UNAVAILABLE","This variant is no longer available.",await snapshot(tx,owner));
  }
  if (command.seenVariantRevision!==String(sku.revision) || command.seenPrice!==decimal(sku.pricePaise)) {
    throw new CartError(409,"TERMS","Price or availability changed. Refresh and review the variant.",await snapshot(tx,owner));
  }
  const quantity=command.quantity+(command.kind==="add" ? line?.quantity??0 : 0);
  if (quantity>sku.stock) {
    throw new CartError(422,"STOCK",sku.stock ? `Only ${sku.stock} available, including units already in your cart.` : "This variant is sold out.",await snapshot(tx,owner));
  }
  const values={quantity,seenPricePaise:sku.pricePaise,seenRevision:sku.revision};
  await tx.insert(items).values({cartId:owner.cartId,variantId:sku.id,...values})
    .onConflictDoUpdate({target:[items.cartId,items.variantId],set:values});
}

export async function lockSelection(tx:Transaction,owner:Owner,code:string) {
  // Lock in publication order. No item can be changed by another writer holding this cart.
  const [product]=await tx.select({id:products.id,name:products.name,status:products.status,active:categories.active})
    .from(products).innerJoin(categories,eq(categories.id,products.categoryId))
    .innerJoin(variants,eq(variants.productId,products.id))
    .where(eq(variants.sku,code)).for("share",{of:[products,categories]});
  const [sku]=await tx.select().from(variants).where(eq(variants.sku,code)).for("share");
  if (!product || !sku || product.id!==sku.productId) throw new CartError(404,"SKU","This variant is unavailable.");
  const where=and(eq(items.cartId,owner.cartId),eq(items.variantId,sku.id));
  const [line]=await tx.select().from(items).where(where);
  return {product,sku,line,where};
}

export async function replay(tx:Transaction,owner:Owner,key:string,digest:Buffer):Promise<Mutation|undefined> {
  const [receipt]=await tx.select().from(receipts)
    .where(and(eq(receipts.cartId,owner.cartId),eq(receipts.requestKey,key)));
  if (receipt) {
    if (!receipt.requestMac.equals(digest)) throw new CartError(409,"KEY","This operation key belongs to a different change.");
    return {operationKey:key,committedRevision:String(receipt.committedRevision),replayed:true,cart:await snapshot(tx,owner)};
  }
}

// Manual and Guide additions share validation, write, renewal and receipt semantics.
export async function commitChange(tx:Transaction,owner:Owner,command:Command,digest:Buffer,authorizationId?:string):Promise<Mutation> {
  const previous=await replay(tx,owner,command.key,digest);
  if (previous) return previous;
  if (command.kind!=="touch") {
    if (command.expected!==String(owner.revision)) {
      throw new CartError(409,"STALE","Your cart changed. Review it before trying again.",await snapshot(tx,owner));
    }
    if (command.kind==="clear") {
      await tx.update(authorizations).set({state:"canceled"}).where(and(eq(authorizations.cartId,owner.cartId),eq(authorizations.state,"pending")));
      await tx.delete(items).where(eq(items.cartId,owner.cartId));
    }
    else await changeLine(tx,owner,command);
    owner.revision+=1n;
    await tx.update(carts).set({revision:owner.revision,updatedAt:sql`clock_timestamp()`}).where(eq(carts.id,owner.cartId));
  }
  const [renewed]=await tx.update(guests).set({
    lastActiveAt:sql`statement_timestamp()`,expiresAt:sql`statement_timestamp() + interval '720 hours'`,
  }).where(and(eq(guests.id,owner.guestId),sql`${guests.expiresAt} > clock_timestamp()`)).returning();
  if (!renewed) throw expired();
  owner.expiresAt=renewed.expiresAt;
  if (authorizationId) {
    const [used]=await tx.update(authorizations).set({state:"used",usedAt:sql`clock_timestamp()`})
      .where(and(eq(authorizations.id,authorizationId),eq(authorizations.cartId,owner.cartId),
        eq(authorizations.state,"granted"),sql`${authorizations.expiresAt}>clock_timestamp()`)).returning();
    if (!used || command.kind!=="add" || used.sku!==command.sku || used.quantity!==command.quantity ||
        String(used.cartRevision)!==command.expected || decimal(used.pricePaise)!==command.seenPrice ||
        String(used.skuRevision)!==command.seenVariantRevision) throw new CartError(409,"AUTH","Review the addition again.");
  }
  await tx.insert(receipts).values({authorizationId,cartId:owner.cartId,requestKey:command.key,requestMac:digest,
    kind:command.kind,outcome:{status:"committed"},committedRevision:owner.revision});
  return {operationKey:command.key,committedRevision:String(owner.revision),replayed:false,cart:await snapshot(tx,owner)};
}

export function cartService(db:Database) {
  function transaction<T>(work:(tx:Transaction)=>Promise<T>) {
    return db.transaction(async tx=>{
      await tx.execute(sql`set local lock_timeout = '2s'`);
      return work(tx);
    });
  }
  function owned<T>(token:string,work:(tx:Transaction,owner:Owner)=>Promise<T>) {
    return transaction(async tx=>{
      const owner=await lockOwner(tx,token);
      if (!owner) throw expired();
      return work(tx,owner);
    });
  }
  return {
    owned,
    bootstrap(token:string) {
      return transaction(async tx=>{
        const existing=await lockOwner(tx,token);
        if (existing) return {token,created:false,cart:await snapshot(tx,existing)};
        // Serialize creation only. Bound anonymous allocations without recording visitor IPs.
        await tx.execute(sql`select pg_advisory_xact_lock(651204)`);
        const [{count}]=await tx.select({count:sql<number>`count(*)::int`}).from(guests)
          .where(sql`${guests.createdAt} > clock_timestamp() - interval '1 minute'`);
        if (count>=120) throw new CartError(429,"BUSY","Please wait a minute before starting a cart.");
        const fresh=issueToken();
        const [guest]=await tx.insert(guests).values({tokenDigest:mac("identity",fresh)}).returning();
        const [cart]=await tx.insert(carts).values({guestId:guest.id}).returning();
        const owner={guestId:guest.id,cartId:cart.id,revision:cart.revision,expiresAt:guest.expiresAt};
        return {token:fresh,created:true,cart:await snapshot(tx,owner)};
      });
    },
    read:(token:string)=>owned(token,snapshot),
    operation(token:string,key:string):Promise<Mutation> {
      return owned(token,async(tx,owner)=>{
        const [receipt]=await tx.select().from(receipts).where(and(eq(receipts.cartId,owner.cartId),eq(receipts.requestKey,key)));
        if (!receipt) throw new CartError(404,"UNKNOWN","No committed change found yet.");
        return {operationKey:key,committedRevision:String(receipt.committedRevision),replayed:true,cart:await snapshot(tx,owner)};
      });
    },
    async mutate(token:string,input:Command):Promise<Mutation> {
      const command=commandSchema.parse(input);
      const digest=mac("receipt",JSON.stringify(command));
      return owned(token,async(tx,owner)=>{
        return commitChange(tx,owner,command,digest);
      });
    },
  };
}

// Bounded maintenance for a trusted local job. Access checks never depend on this running.
export async function purgeExpired(db:Database) {
  return db.execute(sql`delete from guest where id in
    (select id from guest where expires_at <= clock_timestamp() order by expires_at limit 500 for update skip locked)
    and expires_at <= clock_timestamp()`);
}
