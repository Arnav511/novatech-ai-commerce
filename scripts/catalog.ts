import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { six } from "../catalog/six";
import {releaseCatalog,releaseVersion} from "../catalog/release";
import { connect } from "../src/server/db/connection";
import { publish } from "../src/services/catalog";
import { purgeExpired } from "../src/services/cart";
import { createInvite } from "../src/services/assistant/access";

async function main() {
  const command = process.argv[2];
  const db = connect(command==="prepare-browser" ? "browser" : "dev");
  try {
    if (command === "prepare-browser") {
      await migrate(db, {migrationsFolder:"drizzle"});
      // These dedicated loopback harness databases contain only test traffic.
      // Start each browser run with fresh traffic counters, retaining every spend bucket.
      await db.execute(sql`delete from bucket where scope in ('invite-minute','invite-day','network','global','bootstrap','redeem')`);
      if (process.env.PW_RELEASE==="1") await publish(db,releaseCatalog,true);
      else await publish(db,six);
      for (const device of ["desktop","mobile","desktopA","desktopB","mobileA","mobileB"]) {
        const code=process.env["PW_GUIDE_"+device];
        if (code) await createInvite(db,"tester",1,code);
      }
    }
    else if (command === "migrate") await migrate(db, { migrationsFolder: "drizzle" });
    else if (command === "seed") await publish(db, six);
    else if (command === "publish-release") {
      await publish(db,releaseCatalog,true);
      console.log(releaseVersion+" · 30 published products");
    }
    else if (command === "purge-guests") await purgeExpired(db);
    else throw new Error("Unknown operation");
    console.log(`${command} completed on ${command==="prepare-browser"?"shopping_test":"shopping_dev"}`);
  } finally { await db.$client.end(); }
}

main().catch((error:unknown) => {
  console.error(error instanceof Error && !("code" in error) ? error.message :
    "Catalog operation failed. Check local database settings, migrations and fixture validation.");
  process.exitCode = 1;
});
