import { z } from "zod";
import {selection,type Proposal} from "./guide-actions";
import type {Mutation} from "./cart";

export const roles=z.enum(["owner","tester","judge"]);
export type Role=z.infer<typeof roles>;
export type GuideAccessState="disabled"|"invitation-required"|"consent-required"|"active"|"expired"|"temporarily-unavailable";
export const lanes={owner:"evaluation",tester:"development",judge:"demo"} as const;
export const limits={
  minute:4, daily:20, evaluation:80, network:12, global:100, message:1000,
  input:4000, output:500, calls:3, tools:2, retries:1, candidates:5,
  dailyRupees:150, lifetime:900, development:200, evaluationRupees:250, demo:450,
};
export const turnBody=z.strictObject({
  message:z.string().max(limits.message).trim().min(1),
  priorTurnId:z.uuid().nullable(),
  inspectedSku:z.string().regex(/^[A-Z0-9-]{1,100}$/).optional(),
  cartRevision:z.string().regex(/^(0|[1-9]\d{0,18})$/).optional(),
});
export type TurnBody=z.infer<typeof turnBody>;
export class GuideError extends Error {
  constructor(public code:string,public status:number,message:string) {super(message);}
}
export function invalid() {
  return new GuideError("INVALID",422,"I couldn’t verify that request. Try a category and an INR budget.");
}
export function stale() {
  return new GuideError("STALE",409,"This conversation changed or expired. Reset the Guide to start again.");
}
export function timeout() {
  return new GuideError("TIMEOUT",504,"The Guide timed out. Try again or continue with Explore.");
}

export const conditionSchema=z.strictObject({
  code:z.string().max(30),operator:z.enum(["eq","in","lt","lte","gt","gte","exclude"]),
  values:z.array(z.string().min(1).max(40)).min(1).max(10),strength:z.enum(["required","preferred"]),
});
const amount=z.string().regex(/^\d{1,12}\.\d{2}$/).nullable();
export const searchSchema=z.strictObject({
  category:z.enum(["keyboard","mouse","headphones"]).nullable(),
  keywords:z.array(z.string().min(1).max(40)).max(8),
  min:amount,max:amount,minInclusive:z.boolean(),maxInclusive:z.boolean(),
  conditions:z.array(conditionSchema).max(12),
});
export type Search=z.infer<typeof searchSchema>;
export type Condition=z.infer<typeof conditionSchema>;
export const sku=z.string().regex(/^[A-Z0-9-]{1,100}$/);
export const toolSchemas={
  propose_add:selection,
  search_products:searchSchema,
  get_variant:z.strictObject({sku}),
  read_cart:z.strictObject({}),
};
export const toolCall=z.discriminatedUnion("name",[
  z.strictObject({name:z.literal("propose_add"),args:selection}),
  z.strictObject({name:z.literal("search_products"),args:searchSchema}),
  z.strictObject({name:z.literal("get_variant"),args:toolSchemas.get_variant}),
  z.strictObject({name:z.literal("read_cart"),args:toolSchemas.read_cart}),
]);
export type ToolCall=z.infer<typeof toolCall>;
export const decisionSchema=z.strictObject({
  kind:z.enum(["matches","clarify","noMatch","cart","proposal"]),
  skus:z.array(sku).max(5),
});
export type Decision=z.infer<typeof decisionSchema>;
export const recommendation=z.strictObject({sku,variantId:z.uuid(),price:z.string(),revision:z.string(),stock:z.int(),
  name:z.string().optional(),option:z.string().optional(),product:z.string().optional(),
  category:z.string().optional(),connections:z.array(z.string()).max(10).optional()});
export type Recommendation=z.infer<typeof recommendation>;
const direction=z.enum(["weight","price","buttons","battery"]);
// Local session state only. Neither the semantic packet nor the search tool
// receives these ranking instructions.
const preferences=z.strictObject({
  directions:z.array(direction).max(4),
  priorities:z.array(direction).max(4),
  globalPrice:z.boolean(),
});
export type Preferences=z.infer<typeof preferences>;
export const subject=z.enum(["memory","display","audio","input","compute","storage","network","other"]);
export const teaching=z.strictObject({
  topic:z.enum([...subject.options,"dpi","weight","connections","buttons","layout","switches","anc","battery","oledIps"]),
  depth:z.enum(["simple","technical","example","practical"]),
});
export const contextSchema=z.strictObject({search:searchSchema,refs:z.array(sku).max(5),
  study:teaching.optional(),
  preferences:preferences.optional(),
  issue:z.enum(["budget","preference"]).optional(),
  unresolved:z.boolean().optional(),terms:z.array(recommendation).max(5).optional(),focus:sku.optional(),resultsUntil:z.int().optional(),
  inspected:sku.optional(),previous:sku.optional(),family:z.uuid().optional(),
  alternatives:z.array(recommendation).max(20).optional(),
  draft:z.strictObject({kind:z.literal("add"),origin:z.uuid(),until:z.int(),cartRevision:z.string(),
    family:z.uuid().optional(),target:sku.nullable(),quantity:selection.shape.quantity.nullable()}).optional()});
export type Context=z.infer<typeof contextSchema>;
export const emptySearch:Search={category:null,keywords:[],min:null,max:null,minInclusive:true,maxInclusive:true,conditions:[]};
export type Candidate={
  model?:string;colour?:string|null;
  id:string;variantId:string;name:string;category:string;categoryName:string;sku:string;price:string;
  stock:number;revision:string;factIds:string[];
  image:string|null;alt:string|null;option:string;facts:string[];unmet:string[];connections?:string[];
};
export type GuideResult={
  advice?:{sku:string;reason:string;tradeoff?:string};
  turnId:string; kind:Decision["kind"]|"added"|"canceled"; text:string; products:Candidate[]; simulated:boolean;
  proposal?:Proposal;mutation?:Mutation;
  summary?:GuideSummary;resultPosition?:number;
  missingQuantity?:{sku:string;name:string;option:string};
  expiresAt:string;
};
export type GuideSummary={filters:string;results:{name:string;option?:string;selected?:boolean}[]};
