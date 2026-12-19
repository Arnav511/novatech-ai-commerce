import {bound,phaseCap,type Phase} from "@/services/assistant/phase-policy";
import type {pilotSnapshot} from "./accounting";
import {check} from "./pilot-assessment";
import type {Client} from "pg";

// Decision evidence is checked in memory. No IDs or proofs in the attempt log.
export async function verifyAction(db:Pick<Client,"query">,action:string,state:"confirm"|"cancel") {
  const {rows}=await db.query(`select a.mode,a.state,a.sku,a.quantity,r.committed_revision,r.kind
    from "authorization" a left join receipt r on r.authorization_id=a.id and r.cart_id=a.cart_id
    where a.id=$1`,[action]);
  const [a]=rows;
  check(rows.length===1 && a.mode==="confirmed" && a.sku==="KB-BLUE" && a.quantity===1 &&
    (state==="cancel"?a.state==="canceled" && a.kind===null:
      a.state==="used" && a.kind==="add" && a.committed_revision==="1"),"authorization.receipt");
}

type Snapshot=Awaited<ReturnType<typeof pilotSnapshot>>;
export function validate(snapshot:Snapshot,active:boolean,phase:Phase,funded:number,cap:number,start?:number) {
  const {row,audit}=snapshot;
  const dev=Number(row.dev),base=start??dev;
  const limit=phaseCap(base,phase,cap);
  const remaining=limit-dev;
  check(row.pinned===active,"campaign.activation");
  check(row.dev!=null && Number.isSafeInteger(dev) && dev>=base && remaining>=0 && dev>=2305080 &&
    +row.evaluation===8485110 && +row.lifetime===dev+Number(row.evaluation) &&
    audit.microINR===+row.lifetime && !audit.held && audit.unresolved===0 && +row.holds===0 && +row.invalid===0 &&
    dev+remaining<=200000000 && +row.lifetime+remaining<=Math.min(900000000,funded*10000) &&
    +row.day+remaining<=150000000 && remaining<=bound(phase),"accounting.guard");
  return {cost:audit.microINR,attempts:+row.attempts,generations:+row.generations,
    undispatched:+row.undispatched,unresolved:audit.unresolved};
}
