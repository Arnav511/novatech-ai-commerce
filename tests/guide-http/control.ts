import {spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {readFile} from "node:fs/promises";
import {bound,phaseId} from "@/services/assistant/phase-policy";
import {candidate} from "../conversations/contract";
import {scripts,sessions} from "../conversations/phases";
import {verifyAction} from "../conversations/phase-accounting";
import {key} from "../phase-http/fixtures";
import {once} from "node:events";
import {sql} from "drizzle-orm";
import {connect} from "@/server/db/connection";
import {campaign} from "@/server/db/schema";
import {createInvite} from "@/services/assistant/access";
import {activate,disable,mini,offlineFixture,schedule} from "@/services/assistant/campaign";

// Only the local release fixture is reachable from this helper.
async function main(){
  const mode=process.argv[2];
  const phase=phaseId.safeParse(process.env.PW_GUIDE_HTTP).data;
  // All mocked HTTP suites use per-run assistant tables. Keep the shared
  // release fixture's historical counters intact even for legacy pilots.
  if (!process.env.PW_HTTP_INVITE || process.env.OPENAI_API_KEY) throw new Error();
  const schema="phase_"+key(0,"token").slice(0,24);
  process.env.PGOPTIONS="-c search_path="+schema+",public";
  const db=connect("release-test");
  try {
    const pool=db.$client;
    if (mode==="start") {
      if (process.env.PW_CART_TEST!=="1" || process.env.PW_RELEASE!=="1") throw new Error();
      await pool.query("create schema "+schema);
      if ((await pool.query("select current_schema() as name")).rows[0].name!==schema) throw new Error();
      const migration=async(name:string)=>readFile("drizzle/"+name+".sql","utf8");
      await pool.query((await migration("0002_assistant_foundation")).replace(/"public"\.(?!"guest")/g,schema+"."));
      await pool.query("create table receipt (like public.receipt including all); alter table receipt drop column authorization_id");
      await pool.query((await migration("0003_guide_authorization")).replace(/"public"\.(?="turn"|"authorization")/g,schema+"."));
      await pool.query(await migration("0004_provider_readiness"));
      await pool.query((await migration("0005_usage_resolution")).replaceAll('"public".',schema+'.'));
    }
    if ((await pool.query("select current_schema() as name")).rows[0].name!==schema) throw new Error();
    if (mode==="stop") {
      await disable(db);
      await pool.query("drop schema "+schema+" cascade");
      return;
    }
    if (mode==="disable") return await disable(db);
    if (phase && (mode==="confirm" || mode==="cancel")) {
      await verifyAction(db.$client,process.env.PW_ACTION!,mode);
      return;
    }
    if (mode==="audit") {
      const result=await db.execute(sql`select count(*) as attempts,count(*) filter(where status='settled' and input_tokens>0) as generations,
        count(*) filter(where status='settled' and input_tokens=0) as undispatched,
        coalesce((select sum(held_units) from bucket where scope like 'paid-%'),0) as held,
        coalesce(sum(billed_micro),0) as cost,count(*) filter(where status<>'settled') as unresolved
        from usage where not simulated`);
      console.log(JSON.stringify(result.rows[0]));
      return;
    }
    if (mode==="next-minute") {
      await db.execute(sql`delete from bucket where scope in ('invite-minute','network')`);
      return;
    }
    if (mode!=="start" || !process.env.PW_HTTP_INVITE || process.env.PW_CART_TEST!=="1" ||
        process.env.PW_RELEASE!=="1" || process.env.OPENAI_API_KEY) throw new Error("Missing offline harness");
    await db.insert(campaign).values({singleton:true}).onConflictDoNothing();
    const [row]=await db.select().from(campaign);
    await disable(db);
    const permit=await activate(db,{[offlineFixture]:true,ledger:row.ledgerId,model:mini,fx:12000,funded:50000,version:schedule.version});
    const invites=phase?await Promise.all(scripts(phase).map((_,i)=>createInvite(db,"tester",1,key(i,"code")))):
      [await createInvite(db,"tester",1,process.env.PW_HTTP_INVITE)];
    const invite=invites[0];
    if (phase) {
      const attempt=randomUUID(),scope=[candidate,phase,attempt].join(":");
      let i=0;
      Object.assign(process.env,{GUIDE_PHASE_APPROVAL:scope,GUIDE_DIAGNOSTIC_APPROVAL:"public-six-v3",
        GUIDE_OPERATIONS_APPROVAL:scope+":operations-v2:7d",
        APPROVED_CONVERSATION_CANDIDATE:candidate,GUIDE_RETENTION_APPROVAL:scope+":public-six-v3:7d",
        APPROVED_DIAGNOSTIC_MICRO_INR:String(bound(phase)),GUIDE_CEILING_APPROVAL:scope+":30000000",
        GUIDE_FOLLOWUP_REVIEW:scope+":reference-transfer",GUIDE_PHASE_CONFIG:JSON.stringify({
          activation:permit.activation,phase,attempt,start:0,cases:sessions(phase,invites.map(v=>v.id),()=>key(i++,"token"))})});
    }
    const server=spawn(process.execPath,["--import","./tests/guide-http/mock.mjs","node_modules/next/dist/bin/next",
      "start","-H","127.0.0.1","-p","3210"],{stdio:"inherit",windowsHide:true,env:{...process.env,
      ASSISTANT_MODE:"mock-http",GUIDE_TEST_LEDGER:permit.ledger,GUIDE_ACTIVATION:permit.activation,GUIDE_INVITE_ID:invite.id}});
    await once(server,"exit");
  } finally {await db.$client.end();}
}
main().catch(()=>{console.error("Offline Guide fixture failed.");process.exitCode=1;});
