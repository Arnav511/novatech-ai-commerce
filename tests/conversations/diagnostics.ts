import type {Interpretation,Packet} from "@/domain/guide-semantics";
import type {Scenario} from "./contract";

export {diagnosticApproval} from "@/domain/guide-diagnostic";
export const empty:Interpretation={intent:"ambiguous",unresolved:false,changes:[],position:null,relation:null,
  field:null,amount:null,quantity:null,mention:null,attribute:null,other:null};
export function edit(key:Interpretation["changes"][number]["key"],value:string,source:string,
  op:Interpretation["changes"][number]["op"]="eq"):Interpretation["changes"][number] {
  return {key,value,source,op,strength:"required"};
}

// Public synthetic language and independently specified labels. Never imported
// by application routing. Owner review of these labels is required before B.
export const examples:[string,Interpretation][]=[
  ["If you can, shortlist gaming keyboards below ₹4,000 for me!",{...empty,intent:"discover",changes:[
    edit("category","keyboard","keyboards"),edit("purpose","gaming","gaming"),edit("max","4000","below ₹4,000","lt")]}],
  ["That runner-up feels like my pick.",{...empty,intent:"select",position:2}],
  ["What switch technology is fitted to it?",{...empty,intent:"question",field:"switches"}],
  ["Mind totalling the contents of my basket?",{...empty,intent:"read_cart"}],
  ["Scratch the ceiling, cap it at ₹2,800 for now.",{...empty,intent:"correct_requirements",
    changes:[edit("max","2800","cap it at ₹2,800","lte")]}],
  ["Rethink that cap, but I'm torn about how far to move it.",{...empty,intent:"ambiguous",unresolved:true}],
];
export function diagnosticFixture(p:Packet) {
  return examples.find(([text])=>text===p.message)?.[1];
}
export const journey:Scenario={
  id:"D70",difficulty:"context",persona:"gamer",objective:"Refine a gaming shortlist without reusing stale cards",
  steps:[
    {event:"say",state:"list",message:examples[0][0],hard:{category:"keyboards",purpose:"gaming",under:4000}},
    {event:"say",state:"selected",message:examples[1][0],position:2,sku:"KB-BLUE"},
    {event:"say",state:"answer",message:examples[2][0],sku:"KB-BLUE",fact:"switches"},
    {event:"say",state:"cart",message:examples[3][0]},
    {event:"say",state:"list",message:examples[4][0],hard:{category:"keyboards",purpose:"gaming",max:2800}},
    {event:"say",state:"clarify",message:examples[5][0]},
  ],
};
