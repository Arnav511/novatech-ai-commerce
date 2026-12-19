// Private, single-phase operator. No generic message input or phase loop.
import {execFileSync,spawn} from "node:child_process";
import {setTimeout as wait} from "node:timers/promises";
import {createServer} from "node:net";
import {once} from "node:events";
import {readFileSync} from "node:fs";
import {chromium} from "@playwright/test";
import {z} from "zod";
import {privacyVersion} from "@/domain/guide-semantics";
import {limits} from "@/domain/assistant";
import {connect} from "@/server/db/connection";
import {activate,browserConfiguration,browserOrigin,disable,microInr,schedule} from "@/services/assistant/campaign";
import {createInvite} from "@/services/assistant/access";
import {approval,bound,eventLimit,phaseId} from "@/services/assistant/phase-policy";
import {beginAttempt} from "./journal";
import {pilotSnapshot} from "./accounting";
import {candidate,records} from "./contract";
import {check} from "./pilot-assessment";
import {classification,incident,scripts,sessions} from "./phases";
import {delta,runPhase} from "./phase-browser";
import {validate,verifyAction} from "./phase-accounting";

async function main() {
  const env=process.env;
  const [cmd,id,uuid]=process.argv.slice(2);
  const phase=phaseId.parse(id),attempt=z.uuid().parse(uuid);
  check(cmd==="--owner-approved-phase" && process.argv.length===5 && process.stdin.isTTY && process.stdout.isTTY &&
    !env.CI && !env.VERCEL && !env.DEBUG && !env.PWDEBUG && !env.PW_CART_TEST && !env.GUIDE_PHASE_CONFIG &&
    !env.GUIDE_ACTIVATION && !env.GUIDE_INVITE_ID && env.NODE_ENV!=="production" &&
    env.ASSISTANT_MODE==="disabled" && env.AI_ENABLED==="false" && env.GUIDE_MESSAGE_APPROVAL===privacyVersion,
    "privacy.launch");
  const {cap,independent}=approval(env,phase,attempt,candidate);
  const head=()=>execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
  const clean=()=>{
    check(head()===env.APPROVED_RUNNER_COMMIT,"candidate.head");
    check(execFileSync("git",["branch","--show-current"],{encoding:"utf8"}).trim()==="codex/semantic-hardening","candidate.branch");
    execFileSync("git",["diff","--quiet","HEAD","--","src","catalog","package-lock.json","package.json",
      "tests/conversations","scripts","next.config.ts","tsconfig.json"]);
  };
  const childEnv={...env,NODE_ENV:"development" as const,CART_ORIGIN:browserOrigin,
    ASSISTANT_MODE:"browser",AI_ENABLED:"true",NEXT_TELEMETRY_DISABLED:"1"};
  const {policy}=browserConfiguration(childEnv);
  delete process.env.OPENAI_API_KEY;
  clean();
  check(microInr(policy,limits.input,limits.output)*2n===BigInt(eventLimit),"accounting.rate");
  const port=createServer().listen(3213,"127.0.0.1");
  await once(port,"listening");
  await new Promise<void>(resolve=>port.close(()=>resolve()));
  const db=connect("evaluation");
  const lock=await db.$client.connect();
  try {
    check((await lock.query("select pg_try_advisory_lock(84320597) as ok")).rows[0].ok,"campaign.lock");
    const snapshot=()=>pilotSnapshot(lock,policy.ledger);
    const initial=await snapshot();
    let last=validate(initial,false,phase,policy.funded,cap);
    const variants=await lock.query(`select sku,name,price_paise,stock,currency from variant
      join product on product.id=variant.product_id where status='published' and active`);
    check(variants.rowCount===records.length && records.every(v=>variants.rows.some(r=>r.sku===v.sku &&
      r.name===v.name && r.currency==="INR" && r.stock===v.stock && Number(r.price_paise)===v.paise)),"candidate.catalog");
    const start=Number(initial.row.dev);
    const put=beginAttempt("phase-"+phase,attempt,initial.audit,undefined,"shopping-measurement-v6");
    const failures=incident();
    let results=scripts(phase).map(row=>row.map(()=>"untested"));
    try {
      const expiresAt=new Date(Date.now()+7*86400000).toISOString();
      put("scope",{head:head(),cap,start,bound:bound(phase),independent,diagnostic:"public-six-v3",operations:"operations-v2",
        review:phase==="C"?"reference-transfer":undefined,expiresAt});
      const permit=await activate(db,policy);
      try {
        const invites=[];
        for (const row of scripts(phase)) {
          check(row.length>0,"script.empty");
          invites.push(await createInvite(db,"tester",1,undefined,schedule.until));
        }
        const cases=sessions(phase,invites.map(i=>i.id));
        const child=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","-H","127.0.0.1","-p","3213"],{
          stdio:"ignore",windowsHide:true,env:{...childEnv,GUIDE_ACTIVATION:permit.activation,GUIDE_INVITE_ID:"phase-only",
            GUIDE_PHASE_CONFIG:JSON.stringify({phase,attempt,start,activation:permit.activation,cases})}});
        let interrupted=false;
        const stop=()=>{interrupted=true;child.kill();void disable(db,permit).catch(()=>{});};
        process.once("SIGINT",stop);
        process.once("SIGTERM",stop);
        child.once("error",stop);
        try {
          let ready=false;
          for (let i=0;i<45 && !interrupted && child.exitCode===null;i++) {
            await wait(1000);
            ready=await fetch(browserOrigin+"/products",{redirect:"error",signal:AbortSignal.timeout(3000)})
              .then(async r=>{await r.body?.cancel();return r.ok;},()=>false);
            if (ready) break;
          }
          check(ready && !interrupted,"infrastructure.server");
          const browser=await chromium.launch({headless:false,channel:"msedge",
            env:Object.fromEntries(["PATH","SystemRoot","WINDIR","TEMP","TMP","LOCALAPPDATA","USERPROFILE","APPDATA","HOME"]
              .flatMap(k=>env[k]?[[k,env[k]]]:[]))});
          try {
            const meter=async()=>{
              check(!interrupted && child.exitCode===null,"campaign.interrupted");
              clean();
              return validate(await snapshot(),true,phase,policy.funded,cap,start);
            };
            delta(last,await meter(),false);
            results=await runPhase(browser,{mode:"live",phase,independent,codes:invites.map(v=>v.code),
              trace:id=>{
                try {
                  const trace=JSON.parse(readFileSync(".conversation-journal/operations/"+z.uuid().parse(id)+".json","utf8"));
                  return trace.applicationRequestId===id?trace:undefined;
                } catch {return;}
              },
              decision:(id,state)=>verifyAction(lock,id,state),
              tokens:cases.map(v=>v.token),pause:()=>wait(16000),meter,record:(i,j,log,status)=>{
                failures.note(status);
                failures.note(log.secondary);
                const file="event-"+(i+1)+"-"+(j+1);
                const {evidence,...summary}=log;
                if (evidence) put(file+".v3",{expiresAt,evidence});
                put(file,{...summary,status});
                if (log.usage) last={cost:last.cost+log.usage.cost,attempts:last.attempts+log.usage.attempts,
                  undispatched:last.undispatched+log.usage.undispatched,
                  generations:last.generations+log.usage.gen,unresolved:0};
              }});
            put("outcomes",{results});
            delta(last,await meter(),false);
          } catch(error) {failures.note(classification(error));throw error;}
          finally {await browser.close();}
        } finally {
          process.off("SIGINT",stop);
          process.off("SIGTERM",stop);
          if (child.exitCode===null) child.kill();
        }
      } catch(error) {failures.note(classification(error));throw error;}
      finally {await disable(db,permit);}
      const final=await snapshot();
      delta(last,validate(final,false,phase,policy.funded,cap,start),false);
      check(results.flat().every(v=>v==="passed"),"phase.failed");
      put("completed",{status:"completed",results,final:final.audit});
      console.info("Completed",phase,attempt,"accounted delta",last.cost-initial.audit.microINR);
    } catch(error) {
      const final=await snapshot().catch(()=>undefined);
      failures.note(classification(error));
      if (final) {
        try {delta(last,validate(final,false,phase,policy.funded,cap,start),false);}
        catch(problem) {failures.note(classification(problem));}
      } else failures.note("accounting.snapshot");
      put("failed",{status:"failed",results,...failures.report(),final:final?.audit??null});
      throw error;
    }
  } finally {lock.release(true);await db.$client.end();}
}
main().catch(()=>{console.error("Phase stopped. Disable the campaign, inspect the journal and reconcile. Do not retry.");process.exitCode=1;});
