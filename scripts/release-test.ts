import {Pool} from "pg";
import {migrate} from "drizzle-orm/node-postgres/migrator";
import {connect,localTarget} from "../src/server/db/connection";
import {publish} from "../src/services/catalog";
import {releaseCatalog} from "../catalog/release";

async function main() {
  const admin=new Pool(localTarget("test"));
  try {
    const existing=await admin.query("select 1 from pg_database where datname=$1",["shopping_release_test"]);
    if (!existing.rowCount) await admin.query("create database shopping_release_test");
  } finally {await admin.end();}
  const db=connect("release-test");
  try {
    await migrate(db,{migrationsFolder:"drizzle"});
    await publish(db,releaseCatalog,true);
  } finally {await db.$client.end();}
}
main().catch(()=>{
  console.error("Release fixture setup failed. Check the isolated TEST_DATABASE_URL, local database permissions and migrations.");
  process.exitCode=1;
});
