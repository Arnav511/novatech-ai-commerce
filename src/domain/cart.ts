import { z } from "zod";

export const maxQuantity = 2147483647;
const quantity = z.int().positive().max(maxQuantity);
export const skuSchema = z.string().regex(/^[A-Z0-9-]{1,100}$/);
const revision = z.string().regex(/^(0|[1-9]\d{0,18})$/);
const terms = {
  quantity,
  seenPrice: z.string().regex(/^\d{1,17}\.\d{2}$/),
  seenVariantRevision: revision,
};
export const addBody = z.strictObject({sku:skuSchema, ...terms});
export const setBody = z.strictObject({...terms,replaceWith:skuSchema.optional()});
const key = z.uuid();
const edit = {key, expected:revision};
export const commandSchema = z.discriminatedUnion("kind", [
  z.strictObject({kind:z.literal("add"), ...edit, ...addBody.shape}),
  z.strictObject({kind:z.literal("set"), ...edit, sku:skuSchema, ...setBody.shape}),
  z.strictObject({kind:z.literal("remove"), ...edit, sku:skuSchema}),
  z.strictObject({kind:z.literal("clear"), ...edit}),
  z.strictObject({kind:z.literal("touch"), key}),
]);
export type Command = z.infer<typeof commandSchema>;
export type Selection = Pick<z.infer<typeof addBody>,"sku"|"seenPrice"|"seenVariantRevision">;
export type CartLine = {
  productId:string; model?:string; sku:string; name:string; category:string; option:string;
  image:string|null; alt:string|null; quantity:number; stock:number; available:boolean;
  unitPrice:string; previousPrice:string|null; variantRevision:string;
  lineTotal:string; included:boolean; warnings:string[];
};
export type CartView = {
  revision:string; expiresAt:string; currency:"INR"; lines:CartLine[]; subtotal:string; count:number;
};
export type Mutation = {
  operationKey:string; committedRevision:string; replayed:boolean; cart:CartView;
};
export type Bootstrap = {csrf:string; cart:CartView};
export type CartProblem = {code:string;message:string;requestId:string;cart?:CartView};

export function decimal(paise:bigint) {
  return (paise/100n).toString()+"."+(paise%100n).toString().padStart(2,"0");
}

export function assessLine(quantity:number, stock:number, active:boolean, price:bigint, seen:bigint) {
  const warnings:string[]=[];
  const previousPrice=price===seen ? null : decimal(seen);
  if (previousPrice) warnings.push("Price changed. Review the current price.");
  if (!active) warnings.push("Unavailable. Remove this item or check again later.");
  else if (!stock) warnings.push("Sold out. Remove this item or check again later.");
  else if (quantity>stock) warnings.push(`Only ${stock} available. Reduce the quantity or remove this item.`);
  return {previousPrice, warnings, included:active && quantity<=stock, lineTotal:decimal(price*BigInt(quantity))};
}
