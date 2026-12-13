import { z } from "zod";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { publish } from "@/services/catalog";
import { connect } from "@/server/db/connection";
import { campaign,products,variants } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { activate, closed, configuration, disable } from "@/services/assistant/campaign";
import { responsesAdapter } from "@/services/assistant/responses";
import { evaluate, report } from "../tests/release/runner";
import { releaseCatalog } from "../catalog/release";
import { GuideError } from "@/domain/assistant";
import { paise } from "@/domain/catalog";

async function main() {
  const [command,confirm,count]=process.argv.slice(2);
  const db=connect("evaluation");
  try {
    if (command==="stop") {
      await disable(db);
      console.info("Provider dispatch disabled. Review outstanding holds.");
      return;
    }
    if (command==="report") {
      console.info(JSON.stringify(await report(db)));
      return;
    }
    if (command==="prepare") {
      await migrate(db,{migrationsFolder:"drizzle"});
      await publish(db,releaseCatalog,true);
      await db.insert(campaign).values({singleton:true}).onConflictDoNothing();
      const [ledger]=await db.select({id:campaign.ledgerId}).from(campaign);
      console.info("Local campaign ledger ID",ledger.id);
      return;
    }
    if ((command!=="smoke" && command!=="q6") || confirm!=="--owner-approved") throw closed();
    const batch=z.coerce.number().int().min(1).max(60).parse(count??60);
    const {key,policy}=configuration();
    const catalog=await db.select({sku:variants.sku,price:variants.pricePaise,stock:variants.stock,
      active:variants.active,name:products.name,status:products.status}).from(variants).innerJoin(products,eq(variants.productId,products.id));
    if (catalog.length!==39 || !releaseCatalog.every(p=>p.variants.every(v=>catalog.some(r=>r.sku===v.sku &&
      r.price===paise(v.price) && r.stock===v.stock && r.active===v.active && r.name===p.name && r.status==="published")))) throw closed();
    const permit=await activate(db,policy);
    try {
      await evaluate(db,responsesAdapter(permit,key),command,batch);
    } finally {
      await disable(db,permit);
      console.info(JSON.stringify(await report(db)));
    }
  } finally {await db.$client.end();}
}
main().catch(error=>{
  console.error("Evaluation stopped.",error instanceof GuideError?error.code:"Check configuration, migrations and ledger.");
  process.exitCode=1;
});
