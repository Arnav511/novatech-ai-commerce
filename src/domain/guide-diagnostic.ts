import {z} from "zod";
import {conditionSchema,searchSchema,type Search} from "./assistant";
import {intent,keys,purposes,type Interpretation} from "./guide-semantics";
import type {Review} from "./requirement-fidelity";
import {referenceTrace} from "./guide-reference";

// Q2. Closed data types at both ends of the restricted browser channel.
// No free text, literal evidence, product mentions, opaque IDs or proofs.
export const diagnosticApproval="public-six-v3";
const key=z.enum(keys);
const purpose=z.enum([...purposes]);
const price=z.string().regex(/^\d{1,7}\.\d{2}$/);
const values=z.union([z.enum(["true","false","wireless","wired","USB","Bluetooth","receiver","3.5mm",
  "black","white","blue","red","75%","full","linear","membrane","right","left","both","on-ear","over-ear"]),
  z.string().regex(/^\d{1,8}$/)]);
const effective=searchSchema.extend({keywords:z.array(purpose).max(8),
  conditions:z.array(conditionSchema.extend({code:key,values:z.array(values).min(1).max(10)})).max(12)});
const edit=intent.shape.changes.element.omit({source:true}).extend({
  value:z.union([values,price,purpose,searchSchema.shape.category]).nullable(),
});
export const evidenceSchema=z.strictObject({
  relation:intent.shape.relation,attribute:intent.shape.attribute,other:intent.shape.other,
  quantity:z.enum(["absent","provided","unexpected"]),amount:z.enum(["absent","provided","unexpected"]),
  hasMention:z.boolean(),reference:referenceTrace.optional(),ignoredField:z.boolean(),
  intent:intent.shape.intent,position:intent.shape.position,field:intent.shape.field,unresolved:z.boolean(),
  edits:z.array(edit).max(10),outcome:z.enum(["accepted","corrected","rejected","context"]),
  corrected:z.array(key).max(10),rejected:z.array(key).max(20),effective:effective.nullable(),
});
export type Evidence=z.infer<typeof evidenceSchema>;
export function diagnostic(m:Interpretation,prior:Search,review?:Review,reference?:Evidence["reference"]):Evidence|undefined {
  const safe=evidenceSchema.safeParse({
    relation:m.relation,attribute:m.attribute,other:m.other,reference,hasMention:m.mention!==null,
    quantity:m.quantity===null?"absent":["add","quantity","correct","variant"].includes(m.intent)?"provided":"unexpected",
    amount:m.amount===null?"absent":m.relation==="near"?"provided":"unexpected",
    ignoredField:!!m.field && !["compare","question","inspect"].includes(m.intent),
    intent:m.intent,position:m.position,field:m.field,unresolved:m.unresolved,
    edits:m.changes.map(({key,op,strength,value})=>{
      const rule=key==="category"?searchSchema.shape.category:key==="purpose"?purpose:
        key==="max" || key==="min"?price:values;
      const v=rule===price && /^\d{1,7}(\.\d{1,2})?$/.test(value)?Number(value).toFixed(2):value;
      return {key,op,strength,value:op==="drop"?null:rule.safeParse(v).data??null};
    }),
    outcome:m.unresolved || m.intent==="ambiguous" || review && !review.search?"rejected":
      !review?"context":review.corrected.length?"corrected":"accepted",
    corrected:review?.corrected??[],rejected:review?.rejected??[],
    effective:review?review.search??null:prior,
  });
  return safe.data;
}
