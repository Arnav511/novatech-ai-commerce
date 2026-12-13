import {roles} from "../src/domain/assistant";
import {connect} from "../src/server/db/connection";
import {cleanup,createInvite,revoke} from "../src/services/assistant/access";

async function main() {
  const [command,arg,hours]=process.argv.slice(2);
  const db=connect("dev");
  try {
    if (command==="create" && process.stdout.isTTY) {
      // Use the start of submission day until the exact owner cutoff is confirmed.
      const cutoff=Date.parse("2026-12-29T00:00:00+05:30");
      const invite=await createInvite(db,roles.parse(arg),Number(hours??24),undefined,cutoff);
      process.stdout.write("Invite "+invite.id+" expires "+invite.expiresAt.toISOString()+"\nPrivate one-time code: "+invite.code+"\n");
    } else if (command==="revoke") await revoke(db,arg);
    else if (command==="cleanup") await cleanup(db);
    else throw new Error();
  } finally { await db.$client.end(); }
}
main().catch(()=>{
  console.error("Check local settings and migrations. Use an interactive terminal for create owner|tester|judge [1–168 hours], revoke ID or cleanup.");
  process.exitCode=1;
});
