import {createHash} from "node:crypto";
import type {Interpretation} from "@/domain/guide-semantics";

// An opt-in diagnostic returns only a digest for comparing pre-reviewed labels.
// Omit literal evidence spans, normalize equivalent INR formats and edit order.
export function semanticDigest(m:Interpretation) {
  const changes=m.changes.map(({key,op,value,strength})=>[key,op,
    (key==="min" || key==="max") && op!=="drop"?Number(value):value,strength]).sort();
  return createHash("sha256").update(JSON.stringify([m.intent,m.position,m.relation==="current"?null:m.relation,
    m.field,m.attribute,m.amount,m.quantity,m.other,m.unresolved,m.mention,changes])).digest("hex");
}
