import { migrate } from "drizzle-orm/node-postgres/migrator";
import { six } from "../catalog/six";
import { connect } from "../src/server/db/connection";
import { publish } from "../src/services/catalog";

async function main() {
  const db = connect("dev");
  try {
    const command = process.argv[2];
    if (command === "migrate") await migrate(db, { migrationsFolder: "drizzle" });
    else if (command === "seed") await publish(db, six);
    else throw new Error("Unknown operation");
    console.log(`${command} completed on shopping_dev`);
  } finally { await db.$client.end(); }
}

main().catch(() => {
  console.error("Catalog operation failed. Check local database settings, migrations and fixture validation.");
  process.exitCode = 1;
});
