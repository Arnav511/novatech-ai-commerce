// Private operator only. Holds a session advisory lock on a dedicated connection.
import {execFileSync} from "node:child_process";
import {setTimeout as wait} from "node:timers/promises";
import {chromium} from "@playwright/test";
import {Client} from "pg";
import {z} from "zod";
import {localTarget} from "@/server/db/connection";
import {browserOrigin,mini,schedule} from "@/services/assistant/campaign";
import {privacyVersion} from "@/domain/guide-semantics";
import {diagnosticApproval} from "./diagnostics";
import {candidate} from "./contract";
import {ceiling,pilot,pilots,requireSafe,type Pilot} from "./pilot";
import {pilotSnapshot} from "./accounting";
import {openAttempt,reviewAttempt} from "./journal";
import {check as assertPilot} from "./pilot-assessment";

async function main() {
  const env=process.env;
  requireSafe(process.stdin.isTTY && process.stdout.isTTY && !env.OPENAI_API_KEY &&
    env.ASSISTANT_MODE==="disabled" && env.AI_ENABLED==="false" && !env.CI && !env.VERCEL &&
    !env.PW_CART_TEST && !env.DEBUG && !env.PWDEBUG && env.AI_LEDGER_ID);
  const [command,target,attempt]=process.argv.slice(2);
  requireSafe(process.argv.length===5 && z.uuid().safeParse(attempt).success);
  const db=new Client({...localTarget("evaluation"),options:"-c default_transaction_read_only=on"});
  await db.connect();
  try {
    requireSafe((await db.query("select pg_try_advisory_lock(84320597) as ok")).rows[0].ok);
    const ledger=env.AI_LEDGER_ID;
    const snapshot=()=>pilotSnapshot(db,ledger);
    const funded=Number(env.AI_FUNDED_PAISE);
    async function check(required:number,live=true) {
      const {row,audit}=await snapshot();
      assertPilot(row.pinned===live && audit.unresolved===0 && +row.holds===0 && row.dev!==null &&
        +row.dev+required<=(live?10000000:30000000) && +row.lifetime===audit.microINR && +row.lifetime>=8485110 &&
        +row.lifetime+required<=Math.min(900000000,funded*10000) && +row.day+required<=150000000,"accounting.guard");
      return audit;
    }
    if (command==="--owner-reviewed-failure") {
      requireSafe(env.GUIDE_OPERATORS_STOPPED==="true");
      await check(0,false);
      if (target==="legacy-R01") {
        const matched=await db.query(`select 1 from usage_resolution r join usage u on u.id=r.usage_id
          where r.id=$1 and u.status='uncertain' and not u.simulated and u.attempt=2
          and u.created_at>='2026-12-15 09:01:55Z' and u.created_at<'2026-12-15 09:01:56Z'`,[attempt]);
        requireSafe(matched.rowCount===1);
      }
      reviewAttempt(target,attempt);
      return;
    }
    const id=target as Pilot;
    requireSafe(command==="--owner-approved-live-pilot" && pilots.includes(id) &&
      env.AI_MODEL===mini && env.AI_RATE_VERSION===schedule.version && env.AI_INR_PAISE_PER_USD==="12000" &&
      env.AI_PRIVACY_APPROVED==="true" && env.AI_COUNT_VERIFIED_FREE==="true" &&
      Date.now()>=schedule.from && Date.now()<schedule.until && Number.isSafeInteger(funded) && funded>0 && funded<=50000);
    requireSafe(env.APPROVED_CONVERSATION_CANDIDATE===candidate && env.GUIDE_MESSAGE_APPROVAL===privacyVersion);
    if (id==="N01") requireSafe(env.GUIDE_DIAGNOSTIC_APPROVAL===diagnosticApproval &&
      env.APPROVED_DIAGNOSTIC_MICRO_INR==="7560000" && ceiling(id)===7560000);
    execFileSync("git",["diff","--quiet","HEAD","--","src","catalog","package-lock.json","tests/conversations"]);
    const initial=await check(ceiling(id));
    const journal=openAttempt(id,attempt,initial);
    let previous=initial;
    try {
      const launchEnv=Object.fromEntries(["PATH","SystemRoot","WINDIR","TEMP","TMP","LOCALAPPDATA","USERPROFILE","APPDATA","HOME"]
        .flatMap(k=>env[k]?[[k,env[k]]]:[]));
      const browser=await chromium.launch({headless:false,channel:env.PW_CHANNEL,env:launchEnv});
      try {
        const page=await browser.newPage();
        await page.goto(browserOrigin+"/products");
        await page.getByRole("button",{name:"Guide",exact:true}).click();
        console.info("Review consent and redeem the private invitation. The approved case then starts automatically.");
        await page.getByLabel("Message Guide").waitFor({timeout:180000});
        await pilot(page,id,{mode:"live",observe:journal.observe,interpretation:journal.interpretation,
          beforeMessage:async()=>{
            await wait(16000);
            const fresh=await check(1260000);
            assertPilot(fresh.microINR===previous.microINR,"accounting.unrelatedUsage");
          },record:async metric=>{
            const now=await check(0);
            const estimate=now.microINR-previous.microINR;
            assertPilot(estimate>=0 && estimate<=1260000 && now.microINR-initial.microINR<=ceiling(id),"accounting.ceiling");
            journal.record(metric,now,previous);
            previous=now;
          }});
      } finally {await browser.close();}
      journal.complete(previous);
    } catch (error) {
      const final=await snapshot().then(s=>s.audit).catch(()=>undefined);
      console.error(journal.fail(error,final));
      throw error;
    }
  } finally {await db.end();}
}
main().catch(()=>{console.error("Pilot stopped. Check the attempt journal, operator and ledger before further work.");process.exitCode=1;});
