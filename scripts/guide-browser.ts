import {privacyVersion} from "@/domain/guide-semantics";
import {spawn} from "node:child_process";
import {once} from "node:events";
import {sql} from "drizzle-orm";
import {connect} from "@/server/db/connection";
import {createInvite} from "@/services/assistant/access";
import {activate,browserConfiguration,browserOrigin,closed,disable,schedule} from "@/services/assistant/campaign";

// M8.2D. Never auto-arm on startup, refresh, invite redemption or a worker restart.
async function main() {
  if (process.env.GUIDE_MESSAGE_APPROVAL!==privacyVersion || !process.stdout.isTTY || process.argv.length!==3 || process.argv[2]!=="--owner-approved" ||
      process.env.NODE_ENV==="production" || process.env.AI_ENABLED!=="false" ||
      process.env.ASSISTANT_MODE!=="disabled") throw closed();
  const env={...process.env,NODE_ENV:"development" as const,CART_ORIGIN:browserOrigin,
    AI_ENABLED:"true",ASSISTANT_MODE:"browser"};
  const {policy}=browserConfiguration(env);
  const db=connect("evaluation");
  try {
    // Refuse a fresh ledger even if the operator accidentally pins a new UUID.
    const baseline=await db.execute(sql`select scope from bucket where scope in ('paid-evaluation','paid-lifetime')
      and used_units >= 8485110 and held_units=0`);
    if (baseline.rowCount!==2) throw closed();
    const permit=await activate(db,policy);
    try {
      const invite=await createInvite(db,"tester",1,undefined,schedule.until);
      const child=spawn(process.execPath,["node_modules/next/dist/bin/next","dev","-H","127.0.0.1","-p","3213"],{
        env:{...env,GUIDE_ACTIVATION:permit.activation,GUIDE_INVITE_ID:invite.id},
        stdio:"inherit",windowsHide:true,
      });
      const stop=()=>{child.kill();};
      process.once("SIGINT",stop);
      process.once("SIGTERM",stop);
      process.stdout.write("Private one-time invitation for "+browserOrigin+" (one hour): "+invite.code+"\n");
      const [code]=await once(child,"exit");
      if (code) process.exitCode=1;
    } finally {await disable(db,permit);}
  } finally {await db.$client.end();}
}
main().catch(()=>{
  console.error("Restricted Guide stopped. Check local approval, settings and ledger. Run npm run evaluate -- stop if interrupted.");
  process.exitCode=1;
});
