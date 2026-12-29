import "server-only";

import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import { decimal } from "@/domain/cart";
import { formatPrice, labels } from "@/domain/discovery";

type Detail=NonNullable<Awaited<ReturnType<ReturnType<typeof catalog>["detail"]>>>;

// C4–C6 / S2. Keep variant-specific facts and their evidence states bound to each option.
export function presentDetail(p:Detail,allowed?:string[]) {
  const variants=p.options.filter(v=>!allowed || allowed.includes(v.sku))
    .sort((a,b)=>Number(!a.stock)-Number(!b.stock) || Number(a.pricePaise-b.pricePaise) || a.sku.localeCompare(b.sku))
    .map(v=>({id:v.id,sku:v.sku,stock:v.stock,price:formatPrice(v.pricePaise),
      seenPrice:decimal(v.pricePaise),seenVariantRevision:String(v.revision),
      label:p.specifications.find(f=>f.value.variantId===v.id && f.code==="color" && f.value.state==="known")?.value.textValue??v.sku}));
  const facts=p.specifications.map(({code,value:f,unit})=>({
    label:labels[code]??code,variantId:f.variantId,value:f.state==="unknown"?"Unknown":
      f.state==="inapplicable"?"Not applicable":f.boolValue!==null?(f.boolValue?"Yes":"No"):
      f.setValue?.join(", ")??f.textValue??(f.numberValue+" "+(unit??"")).trim(),
  }));
  return {id:p.id,model:p.model,name:p.name,category:p.category.slug,categoryName:p.category.name,
    description:p.description,functionText:p.functionText,useCases:p.useCases,variants,facts,
    gallery:p.gallery.map(m=>({src:m.assetPath,alt:m.alt,variantId:m.variantId}))};
}

export async function catalogChoices(request:{q:string}|{family:string}|{id:string}) {
  const repo=catalog(database());
  if("id" in request) {
    const detail=await repo.detail(request.id);
    return detail ? presentDetail(detail) : null;
  }
  const search="q" in request;
  const cards=await repo.list(search ? {q:request.q,sort:"relevance"} : {category:request.family,sort:"nameAsc"});
  return cards.slice(0,search?5:60).map(({id,name,sku,pricePaise,stock,matchingSkus})=>
    ({id,name,sku,price:formatPrice(pricePaise),stock,matchingSkus}));
}
