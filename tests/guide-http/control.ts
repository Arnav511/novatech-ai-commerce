import {spawn} from "node:child_process";
import {once} from "node:events";
import {sql} from "drizzle-orm";
import {connect} from "@/server/db/connection";
import {campaign} from "@/server/db/schema";
import {createInvite} from "@/services/assistant/access";
import {activate,disable,mini,schedule} from "@/services/assistant/campaign";

// Only the local release fixture is reachable from this helper.
async function main(){
  const mode=process.argv[2];
  const db=connect("release-test");
  try {
    if (mode==="stop") return await disable(db);
    if (mode==="next-minute") {
      await db.execute(sql`delete from bucket where scope in ('invite-minute','network')`);
      return;
    }
    if (mode!=="start" || !process.env.PW_HTTP_INVITE || process.env.PW_CART_TEST!=="1" ||
        process.env.PW_RELEASE!=="1" || process.env.OPENAI_API_KEY) throw new Error("Missing offline harness");
    await db.insert(campaign).values({singleton:true}).onConflictDoNothing();
    const [row]=await db.select().from(campaign);
    await disable(db);
    const permit=await activate(db,{ledger:row.ledgerId,model:mini,fx:12000,funded:50000,version:schedule.version});
    const invite=await createInvite(db,"tester",1,process.env.PW_HTTP_INVITE);
    const server=spawn(process.execPath,["--import","./tests/guide-http/mock.mjs","node_modules/next/dist/bin/next",
      "start","-H","127.0.0.1","-p","3210"],{stdio:"inherit",windowsHide:true,env:{...process.env,
      ASSISTANT_MODE:"mock-http",GUIDE_TEST_LEDGER:permit.ledger,GUIDE_ACTIVATION:permit.activation,GUIDE_INVITE_ID:invite.id}});
    await once(server,"exit");
  } finally {await db.$client.end();}
}
main().catch(()=>{console.error("Offline Guide fixture failed.");process.exitCode=1;});
