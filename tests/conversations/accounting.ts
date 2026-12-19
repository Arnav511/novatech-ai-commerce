import type {Client} from "pg";

// A verified adjustment replaces a maximum. Never sum both or count
// unknown tokens as verified usage.
export async function pilotSnapshot(db:Pick<Client,"query">,ledger:string) {
  const {rows:[row]}=await db.query(`with events as (
    select u.*,r.method,r.accounted_micro,r.input_tokens as verified_input,r.output_tokens as verified_output
    from usage u left join lateral (select * from usage_resolution where usage_id=u.id
      order by method='verified' desc limit 1) r on true where not u.simulated)
    select (select activation is not null from provider_campaign where ledger_id=$1) as pinned,
    (select sum(held_units) from bucket where scope like 'paid-%') as holds,
    (select used_units from bucket where scope='paid-development') as dev,
    (select used_units from bucket where scope='paid-lifetime') as lifetime,
    (select used_units from bucket where scope='paid-day' and window_end>now()) as day,
    count(*) as attempts,count(*) filter(where status='settled' and input_tokens>0) as generations,
    count(*) filter(where status='settled' and input_tokens=0) as undispatched,
    count(*) filter(where status='settled' and (billed_micro is null or billed_micro>reserved_micro or
      (input_tokens=0 and (output_tokens<>0 or billed_micro<>0)) or
      (input_tokens>0 and billed_micro<=0))) as invalid,
    (select used_units from bucket where scope='paid-evaluation') as evaluation,
    count(*) filter(where status<>'settled' and method is null) as unresolved,
    sum(reserved_micro) filter(where status<>'settled' and method is null) as held,
    sum(coalesce(verified_input,input_tokens)) as inputs,sum(coalesce(verified_output,output_tokens)) as outputs,
    count(*) filter(where method='maximum') as conservative,sum(coalesce(accounted_micro,billed_micro)) as cost from events`,[ledger]);
  const audit={conservative:+row.conservative,input:+row.inputs,output:+row.outputs,microINR:+row.cost,held:+row.held,unresolved:+row.unresolved};
  return {row,audit};
}
