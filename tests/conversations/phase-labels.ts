import type {Interpretation} from "@/domain/guide-semantics";
import {empty,edit} from "./diagnostics";
import {scripts} from "./phases";

// Exact public labels for discrepancy reporting and the offline transport only.
const study=[edit("category","headphones","headphones"),edit("purpose","study","study"),edit("max","4000","up to ₹4,000","lte")];
const labels:Partial<Interpretation>[][]=[
  [{intent:"discover",changes:[edit("category","mouse","mice"),edit("purpose","gaming","gaming"),
    edit("weight","65","under 65 g","lt"),{...edit("color","white","white"),strength:"preferred"},edit("max","6000","up to ₹6,000","lte")]},
    {intent:"compare",position:1,other:2,field:"dpi"},{intent:"select",position:2,mention:"runner-up"},
    {intent:"correct_requirements",changes:[edit("max","1000","₹1,000 inclusive","lte")]}],
  [{intent:"add",mention:"KB-BLUE"}],
  [{intent:"discover",changes:[edit("category","mouse","mice"),edit("purpose","office","office"),edit("max","2500","below ₹2,500","lt")]},
    {intent:"select",attribute:"blue"},{intent:"correct_requirements",changes:[edit("max","1500","₹1,500 inclusive","lte")]},
    {intent:"select",position:1}],
  [{intent:"discover",changes:study},{intent:"select",attribute:"blue"},{intent:"question",field:"price",relation:"current"},
    {intent:"unsupported"}],
  [{intent:"discover",changes:[edit("category","keyboard","keyboards"),edit("purpose","programming","programming"),
    edit("max","4000","below ₹4,000","lt")]},{intent:"select",mention:"Orbit 75"}],
  [{intent:"discover",changes:study},{intent:"select",relation:"last"},{intent:"question",field:"color",relation:"current"}],
];
export function phaseFixture(message:string) {
  const cases=[...scripts("A"),...scripts("B"),...scripts("C")];
  for (const [i,row] of cases.entries()) {
    const label=labels[i][row.findIndex(e=>e.message===message)];
    if (label) return {...empty,...label};
  }
}
