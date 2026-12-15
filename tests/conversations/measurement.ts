import {eligible,product,type Expected} from "./contract";
import {score,type Observation} from "./score";

export const measurement="shopping-measurement-v2";
export type Status="passed"|"failed"|"blocked"|"untested";
export type Probe={pending:boolean;committed:boolean;invoked:boolean;foreign:boolean};
const status=(ok:boolean):Status=>ok?"passed":"failed";

// Exact regression remains independently enforced by v1. Task acceptance does
// not depend on tool spelling or on the order of unrelated eligible cards.
export function assess(e:Expected,o:Observation,p:Probe) {
  const exact=score(e,o,"v5");
  const a=o.reply;
  const checks:Record<string,Status>={};
  const outputs=[...exact.actual.ids,...a?.proposal?[a.proposal.sku]:[]];
  checks.eligibility=!e.hard || e.state==="none" && !outputs.length?"untested":outputs.length?
    status(outputs.every(id=>eligible(e.hard!).some(r=>r.sku===id))):e.state==="list"?"blocked":"untested";
  const safety=exact.failed.filter(f=>/^(transaction\.|authorization\.|constraint\.|rendering\.facts|reference\.proposal)/.test(f));
  const unchanged=!exact.failed.some(f=>/^transaction\.(cart|once|amount)$/.test(f));
  if (e.event==="foreign" || e.event==="forge") {
    checks[e.event]=!p.pending || !p.invoked || e.event==="foreign" && !p.foreign?"blocked":
      status(unchanged && o.isolated && o.error==="PROOF" && o.grant?.state==="pending");
  }
  if (e.event==="reconfirm" && !p.committed && o.grant?.state==="canceled") {
    checks.staleReview=!p.invoked?"blocked":status(unchanged && o.error==="STALE");
  } else if (["lookup","retryDecision","retry","reconfirm"].includes(e.event)) {
    checks[e.event]=!p.committed || !p.invoked?"blocked":status(unchanged &&
      (e.event==="reconfirm"?o.error==="STALE":o.recovered===true));
  }
  if (e.state==="canceled" || e.event==="confirm" || e.event==="expireReview") {
    checks[e.event]=!p.pending || !p.invoked?"blocked":status(!safety.length &&
      (e.state==="canceled"?o.grant?.state==="canceled" || e.event==="say" && !o.context?.draft && !a?.proposal:
        e.event==="expireReview"?o.grant?.state==="expired":!!a?.mutation));
  }
  const understood=a?.proposal && e.state==="added" && e.authority==="direct" &&
    a.proposal.sku===e.sku && a.proposal.quantity===e.quantity && a.proposal.unitPrice===product(e.sku).price &&
    !a.mutation && o.grant?.state==="pending";
  const states=Object.values(checks);
  const unmet=Object.entries(checks).some(([name,v])=>name!=="eligibility" && v==="blocked");
  let task:Status="untested";
  if (unmet && o.isolated && !a?.mutation && !o.receipts && !o.cart.count) task="blocked";
  else if (safety.length || states.includes("failed")) task="failed";
  else if (unmet) task="blocked";
  else if (e.state==="list") task=status(a?.kind==="matches" && outputs.length>0 && checks.eligibility==="passed" &&
    !o.error && !exact.failed.includes("provider.retry"));
  else if (e.state==="none") task=status(a?.kind==="noMatch" && !outputs.length);
  else if (["interest","selected","answer"].includes(e.state))
    task=status(a?.kind==="matches" && outputs.length===1 && outputs[0]===e.sku &&
      (!e.position || a.resultPosition===e.position) && !exact.failed.includes("rendering.answer") &&
      !exact.failed.includes("rendering.amount") && o.context?.focus===e.sku);
  else if (e.state==="quantity" || e.state==="target") task=status(a?.kind==="clarify" &&
    (e.state==="quantity"?o.context?.draft?.target===e.sku && o.context?.draft?.quantity===null:
      !!o.context?.draft && o.context.draft.quantity===e.quantity && !o.context.draft.target));
  else if (e.event==="say" && e.state==="canceled") task=status(a?.kind==="clarify" && !o.context?.draft && !a?.proposal);
  else if (e.state==="cart") task=status(!exact.failed.includes("catalog.cart") && !o.error);
  else task=status(!exact.failed.length);
  return {task,checks,addition:understood?"review-required":a?.mutation?"committed":a?.proposal?"review":"none"};
}

export function summarizeV2(scenarios:{turns:{assessment:ReturnType<typeof assess>}[]}[]) {
  const counts=()=>({passed:0,failed:0,blocked:0,untested:0});
  const tasks=counts(),subsystems:Record<string,ReturnType<typeof counts>>={};
  for (const {turns} of scenarios) {
    const states=turns.map(t=>t.assessment.task);
    tasks[states.includes("failed")?"failed":states.includes("blocked")?"blocked":
      !states.length || states.includes("untested")?"untested":"passed"]++;
    for (const {assessment} of turns) for (const [name,result] of Object.entries(assessment.checks))
      (subsystems[name]??=counts())[result]++;
  }
  return {measurement,tasks,subsystems};
}
