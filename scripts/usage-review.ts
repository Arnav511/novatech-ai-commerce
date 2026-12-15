// Local owner only. No HTTP endpoint, provider client, automatic decisions or key.
import {migrate} from "drizzle-orm/node-postgres/migrator";
import {z} from "zod";
import {connect} from "@/server/db/connection";
import {inspectLedger,reconcile} from "@/services/assistant/reconcile";
import {closed} from "@/services/assistant/campaign";

async function main() {
  const [command,usageId,id,evidence,...counts]=process.argv.slice(2);
  const env=process.env;
  if (!process.stdin.isTTY || !process.stdout.isTTY || env.OPENAI_API_KEY ||
      env.AI_ENABLED!=="false" || env.ASSISTANT_MODE!=="disabled" || env.NODE_ENV==="production") throw closed();
  const ledger=z.uuid().parse(env.AI_LEDGER_ID);
  const db=connect("evaluation");
  try {
    if (command==="inspect" && !usageId) {
      console.log(JSON.stringify(await inspectLedger(db,ledger)));
      return;
    }
    if (env.GUIDE_OPERATORS_STOPPED!=="true") throw closed();
    if (command==="--owner-approved-migration" && !usageId) {
      const pin=await db.$client.query("select 1 from provider_campaign where activation is null and ledger_id=$1",[ledger]);
      if (pin.rowCount!==1) throw closed();
      await migrate(db,{migrationsFolder:"drizzle"});
      return;
    }
    const maximum=command==="--owner-approved-maximum";
    if (maximum?counts.length!==0:command!=="--owner-approved-verified" ||
        counts.length!==3 || counts.some(n=>!/^\d{1,5}$/.test(n))) throw closed();
    const [input,cached,output]=counts.map(Number);
    const result=await reconcile(db,{ledger,usageId,id,evidence,approved:true,stopped:true,
      ...maximum?{method:"maximum"}:{method:"verified",input,cached,output}});
    console.log("Review",result.record.id,result.record.method,"accounted micro-INR",
      result.record.accounted.toString(),result.replay?"already applied":"applied");
  } finally {await db.$client.end();}
}
main().catch(()=>{console.error("Review stopped. Inspect the pinned ledger before proceeding.");process.exitCode=1;});
