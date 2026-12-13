import {z} from "zod";
import {maxQuantity,skuSchema} from "./cart";

export const selection=z.strictObject({sku:skuSchema,quantity:z.int().min(1).max(maxQuantity)});
export type Selection=z.infer<typeof selection>;
export const decisionBody=z.strictObject({
  turnId:z.uuid(),
  decision:z.enum(["confirm","cancel"]),proof:z.string().regex(/^[\w-]{43}$/),
  expected:z.string().regex(/^(0|[1-9]\d{0,18})$/),
});
export type ActionBody=z.infer<typeof decisionBody>;
export type Proposal=Selection & {
  id:string;proof:string;expected:string;name:string;option:string;unitPrice:string;stock:number;
  resultingQuantity:number;lineTotal:string;expiresAt:string;
};
const numbers=["one","two","three","four","five","six","seven","eight","nine","ten"];
const ordinals=["first","second","third","fourth","fifth"];

// Complete, affirmative shopper sentences only. Never scan for embedded commands.
export function recognize(message:string,refs:string[],results:readonly {sku:string;name?:string;option?:string}[] = []) {
  const match=/^(?:please +)?(add|review|propose|i want|i'd like|i am interested in|i'm interested in) +([1-9]\d{0,9}|[a-z]+) +(?:of +)?(?:(?:sku +)?([a-z0-9]+-[a-z0-9-]+)|(?:the +)?(first|second|third|fourth|fifth) +(result|one|option))(?: +to +(?:my +|the +)?cart)?[.!]?$/i.exec(message.trim());
  if (!match) {
    const named=/^(?:review|i want) +([1-9]\d{0,9}|[a-z]+) +(?:of +)?(.+)$/i.exec(message.trim());
    if (!named) return;
    const [,count,target]=named;
    const known=results.filter(({name,option})=>name &&
      [name,option?name+" "+option:name].some(v=>v.toLowerCase()===target.toLowerCase()));
    if (known.length!==1) return;
    const parsed=selection.safeParse({sku:known[0].sku,quantity:Number(count)||numbers.indexOf(count.toLowerCase())+1});
    return parsed.success?{direct:false,byReference:true,args:parsed.data}:undefined;
  }
  const [,verb,count,code,ordinal]=match;
  const quantity=Number(count)||numbers.indexOf(count.toLowerCase())+1;
  const sku=code?.toUpperCase()??refs[ordinals.indexOf(ordinal.toLowerCase())];
  const parsed=selection.safeParse({sku,quantity});
  if (!parsed.success) return;
  return {direct:verb.toLowerCase()==="add",byReference:!code,args:parsed.data};
}

export function clarification(text:string,refs:string[]) {
  if (/\b(remove|clear|delete|replace|set|buy|pay|purchase|checkout|order)\b/i.test(text))
    return "I can only add one SKU at a time. Use the cart to edit or remove items. Purchasing is unavailable.";
  if (/\b(add|want|interested|like|review|propose|sku|result)\b/i.test(text))
    return refs.length?"Which exact SKU and how many? You can say “Review one of the first result” to check the terms.":
      "Which exact SKU and how many? Say “Review 2 of KB-BLUE” to check the terms or “Add 2 of KB-BLUE” to add directly.";
  return "What are you shopping for? Try “keyboards under ₹4,000” or “show my cart”. I can only read the catalog and your cart without an add instruction or confirmation.";
}
