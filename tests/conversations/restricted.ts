// Future operator entry point only. Does not start a server, obtain invitations,
// arm a campaign or call a provider directly. Never imported by automated tests.
import {execFileSync} from "node:child_process";
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {setTimeout as wait} from "node:timers/promises";
import {chromium} from "@playwright/test";
import {Pool} from "pg";
import {localTarget} from "@/server/db/connection";
import {browserOrigin,mini,schedule} from "@/services/assistant/campaign";
import {privacyVersion} from "@/domain/guide-semantics";
import {diagnosticApproval} from "./diagnostics";
import {candidate} from "./contract";
import {ceiling,pilot,pilots,requireSafe,type Pilot} from "./pilot";

const root=".conversation-journal/"+candidate;
function save(name:string,data:unknown) {
  writeFileSync(root+"/"+name+".json",JSON.stringify(data),{flag:"wx",mode:0o600});
}
async function main() {
  const env=process.env;
  const id=process.argv[3] as Pilot;
  requireSafe(process.stdin.isTTY && process.stdout.isTTY && process.argv.length===4 &&
    process.argv[2]==="--owner-approved-live-pilot" && pilots.includes(id) &&
    env.ASSISTANT_MODE==="disabled" && env.AI_ENABLED==="false" && !env.CI && !env.VERCEL && !env.PW_CART_TEST &&
    env.AI_MODEL===mini && env.AI_RATE_VERSION===schedule.version && env.AI_INR_PAISE_PER_USD==="12000" &&
    env.AI_PRIVACY_APPROVED==="true" && env.AI_COUNT_VERIFIED_FREE==="true" && env.AI_LEDGER_ID &&
    Date.now()>=schedule.from && Date.now()<schedule.until && !env.DEBUG && !env.PWDEBUG);
  requireSafe(env.APPROVED_CONVERSATION_CANDIDATE===candidate && env.GUIDE_MESSAGE_APPROVAL===privacyVersion);
  if (id==="N01") requireSafe(env.GUIDE_DIAGNOSTIC_APPROVAL===diagnosticApproval &&
    env.APPROVED_DIAGNOSTIC_MICRO_INR==="7560000" && ceiling(id)===7560000);
  execFileSync("git",["diff","--quiet","HEAD","--","src","catalog","package-lock.json","tests/conversations"]);
  const funded=Number(env.AI_FUNDED_PAISE);
  requireSafe(Number.isSafeInteger(funded) && funded>0 && funded<=50000);
  mkdirSync(root,{recursive:true});
  for (const other of pilots) {
    if (!existsSync(root+"/"+other+".started.json")) continue;
    // A started case without a verified terminal marker blocks the entire batch.
    const done=JSON.parse(readFileSync(root+"/"+other+".done.json","utf8"));
    requireSafe(done.id===other && done.candidate===candidate && done.complete===true);
    if (other===id) {console.info("Already completed");return;}
  }
  const pool=new Pool({...localTarget("evaluation"),max:1,options:"-c default_transaction_read_only=on"});
  async function audit(required:number) {
    const {rows:[row]}=await pool.query(`select
      (select activation is not null from provider_campaign where ledger_id=$1) as pinned,
      (select count(*) from usage where not simulated and status<>'settled') as unresolved,
      (select sum(held_units) from bucket where scope like 'paid-%') as holds,
      (select used_units from bucket where scope='paid-development') as dev,
      (select used_units from bucket where scope='paid-lifetime') as lifetime,
      (select used_units from bucket where scope='paid-day' and window_end>now()) as day,
      sum(input_tokens) as inputs,sum(output_tokens) as outputs,sum(billed_micro) as cost
      from usage where not simulated`,[env.AI_LEDGER_ID]);
    requireSafe(row.pinned && +row.unresolved===0 && +row.holds===0 && row.dev!==null &&
      +row.dev+required<=10000000 && +row.lifetime===+row.cost && +row.lifetime>=8485110 &&
      +row.lifetime+required<=Math.min(900000000,funded*10000) && +row.day+required<=150000000);
    return {input:+row.inputs,output:+row.outputs,microINR:+row.cost};
  }
  try {
    const initial=await audit(ceiling(id));
    // Never forward application secrets to a browser subprocess.
    const launchEnv=Object.fromEntries(["PATH","SystemRoot","WINDIR","TEMP","TMP","LOCALAPPDATA","USERPROFILE","APPDATA","HOME"]
      .flatMap(k=>env[k]?[[k,env[k]]]:[]));
    const browser=await chromium.launch({headless:false,channel:env.PW_CHANNEL,env:launchEnv});
    try {
      const page=await browser.newPage();
      await page.goto(browserOrigin+"/products");
      await page.getByRole("button",{name:"Guide",exact:true}).click();
      console.info("Review consent and redeem the private invitation in the browser. The approved case then starts automatically.");
      await page.getByLabel("Message Guide").waitFor({timeout:180000});
      save(id+".started",{id,candidate,initial});
      let previous=initial;
      await pilot(page,id,{mode:"live",
        interpretation:(turn,status)=>save(id+".interpretation."+turn,{candidate,turn,status}),
        beforeMessage:async()=>{
        await wait(16000);
        const fresh=await audit(1260000);
        requireSafe(fresh.microINR===previous.microINR);
      },record:async metric=>{
        const now=await audit(0);
        const estimate=now.microINR-previous.microINR;
        requireSafe(estimate>=0 && estimate<=1260000 && now.microINR-initial.microINR<=ceiling(id));
        save(id+"."+metric.turn,{...metric,usageMicroINR:estimate,input:now.input-previous.input,output:now.output-previous.output});
        previous=now;
      }});
      save(id+".done",{id,candidate,complete:true,usageMicroINR:previous.microINR-initial.microINR});
    } finally {await browser.close();}
  } finally {await pool.end();}
}
main().catch(()=>{console.error("Pilot stopped. Stop the operator and reconcile before any further evaluation.");process.exitCode=1;});
