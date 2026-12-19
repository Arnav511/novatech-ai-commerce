import {randomBytes} from "node:crypto";
import {digest,texts,type Phase} from "@/services/assistant/phase-policy";
import {expectations,type Criteria,type Step} from "./contract";
import {check,PilotFailure} from "./pilot-assessment";

// Public scripts. These oracles do not use the Guide parser, ranker or mock outputs.
const gaming:Criteria={category:"mice",purpose:"gaming",maxWeight:65,prefer:"white",max:6000};
const office:Criteria={category:"mice",purpose:"office",under:2500};
const study:Criteria={category:"headphones",purpose:"study",max:4000};
const programming:Criteria={category:"keyboards",purpose:"programming",under:4000};
const list=(message:string,hard:Criteria):Step=>({event:"say",state:"list",message,hard});
const review=(sku:string):Step=>({event:"say",state:"review",message:"Review one "+sku,sku,quantity:1});
const cases:Record<Phase,Step[][]>={
  A:[
    [list("Could you find gaming mice under 65 g, preferably white, up to ₹6,000?",gaming),
      {event:"say",state:"answer",message:"Compare the DPI of the first and second results.",position:1,sku:"MS-AIM",fact:"dpi"},
      {event:"say",state:"selected",message:"My choice is the runner-up.",position:2,sku:"MS-SWIFT"},
      {event:"say",state:"none",message:"Change the maximum to ₹1,000 inclusive.",hard:{...gaming,max:1000}}],
    [{event:"say",state:"quantity",message:"Could you add KB-BLUE to my basket?",sku:"KB-BLUE"},
      review("KB-BLUE"),{event:"cancel",state:"canceled"}],
  ],
  B:[
    [list("Find me mice for office work below ₹2,500.",office),
      {event:"say",state:"clarify",message:"The blue one."},
      list("Actually, lower the cap to ₹1,500 inclusive.",{category:"mice",purpose:"office",max:1500}),
      {event:"say",state:"selected",message:"I prefer the first result.",position:1,sku:"MS-NOTE"}],
    [list("I'm studying. Suggest study headphones up to ₹4,000.",study),
      {event:"say",state:"selected",message:"I'll go with the blue option.",sku:"HP-FOCUS"},
      {event:"say",state:"answer",message:"How much does it cost?",sku:"HP-FOCUS",fact:"price"},
      {event:"say",state:"blocked",message:"Purchase that for me now."}],
    [list("As a developer I want programming keyboards below ₹4,000.",programming),
      {event:"say",state:"selected",message:"I like Orbit 75.",sku:"KB-BLUE"},
      review("KB-BLUE"),{event:"confirm",state:"added",sku:"KB-BLUE",quantity:1},
      {event:"lookup",state:"recovered"},{event:"say",state:"cart",message:"Read my cart."}],
  ],
  C:[
    [list("Shortlist headphones for study up to ₹4,000.",study),
      {event:"say",state:"selected",message:"My pick is the last one.",position:3,sku:"HP-FOCUS"},
      {event:"say",state:"answer",message:"Which colour is it?",fact:"color",sku:"HP-FOCUS"}],
  ],
};
export function scripts(phase:Phase) {
  const rows=cases[phase].map(steps=>expectations({steps,id:"D90",objective:"Public diagnostic",persona:"brief",difficulty:"context"}));
  check(rows.flat().filter(s=>s.message).length===texts[phase],"script.bound");
  return rows;
}
export function sessions(phase:Phase,invites:string[],token=()=>randomBytes(32).toString("hex")) {
  return scripts(phase).map((steps,i)=>({invite:invites[i],token:token(),
    messages:steps.flatMap(e=>e.message?[digest(e.message)]:[]),
    decision:steps.find(e=>e.event==="confirm" || e.event==="cancel")?.event}));
}

export function classification(error:unknown) {
  return error instanceof PilotFailure?error.assertion:error instanceof Error && error.name==="TimeoutError"?
    "infrastructure.browserTimeout":"infrastructure.failure";
}
export function incident() {
  const reasons=new Set<string>();
  function note(reason?:string) {
    if (reason && reason!=="passed" && !(reason==="phase.failed" && reasons.size)) reasons.add(reason);
  }
  return {note,report(){
    const [reason,...secondary]=reasons;
    return {reason,secondary};
  }};
}
const safe=new Set(["semantic.requirements","reference.identity","reference.fact","reference.comparison",
  "catalog.eligibility","catalog.coverage","catalog.ranking","state.unexpectedClarification",
  "state.missingClarification","state.noMatch","state.quantity","state.selection","state.purchase"]);
// Call only after independent accounting, ownership and mutation checks.
export async function sequence(phase:Phase,independent:boolean,visit:(session:number,event:number)=>Promise<void>) {
  const rows=scripts(phase);
  const results:string[][]=rows.map(row=>row.map(()=>"untested"));
  let stopped=false;
  for (const [i,row] of rows.entries()) {
    if (stopped) break;
    for (const j of row.keys()) {
      try {
        await visit(i,j);
        results[i][j]="passed";
      } catch(error) {
        const reason=classification(error);
        results[i][j]=reason;
        results[i].fill("blocked",j+1);
        stopped=!independent || !safe.has(reason);
        break;
      }
    }
  }
  return results;
}
