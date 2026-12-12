import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { database } from "@/server/db/connection";
import { catalog } from "@/server/db/catalog";
import { formatPrice, labels, parseDiscovery, queryParams, type RawQuery } from "@/domain/discovery";
import { ProductDetail } from "./product-detail";
import { decimal } from "@/domain/cart";

export type DetailRoute={params:Promise<{id:string}>;searchParams:Promise<RawQuery>};
export async function InspectProduct({params,searchParams}:DetailRoute) {
  const [{id},raw]=await Promise.all([params,searchParams]);
  if(!z.uuid().safeParse(id).success) notFound();
  const repo=catalog(database());
  const p=await repo.detail(id);
  if(!p || !p.options.length) notFound();
  const query=queryParams(raw);
  const requested=query.get("sku");
  query.delete("sku");
  let allowed:string[]|undefined;
  if(query.size) {
    const categories=await repo.categories();
    let filters;
    try {filters=parseDiscovery(query,categories.map(c=>c.slug));} catch {notFound();}
    const match=(await repo.list(filters)).find(row=>row.id===id);
    allowed=match?.matchingSkus??[];
  }
  const variants=p.options.filter(v=>!allowed || allowed.includes(v.sku))
    .sort((a,b)=>Number(!a.stock)-Number(!b.stock) || (a.pricePaise<b.pricePaise?-1:a.pricePaise>b.pricePaise?1:a.sku.localeCompare(b.sku)))
    .map(v=>({id:v.id,sku:v.sku,stock:v.stock,price:formatPrice(v.pricePaise),
      seenPrice:decimal(v.pricePaise),seenVariantRevision:String(v.revision),
      label:p.specifications.find(f=>f.value.variantId===v.id && f.code==="color")?.value.textValue??v.sku}));
  if(!variants.length || (requested && !variants.some(v=>v.sku===requested))) return <section className="empty">
    <h2>Variant unavailable</h2><p>The selected variant no longer matches this view.</p>
    <a href={"/products/"+id}>View current variants →</a></section>;
  const facts=p.specifications.map(({code,value:f,unit})=>({
    label:labels[code]??code,variantId:f.variantId,value:f.state==="unknown"?"Unknown":
      f.state==="inapplicable"?"Not applicable":f.boolValue!==null?(f.boolValue?"Yes":"No"):
      f.setValue?.join(", ")??f.textValue??(f.numberValue+" "+(unit??"")).trim(),
  }));
  return <ProductDetail key={id+query.toString()+(requested??"")} initial={requested??variants[0].sku} product={{
    name:p.name,category:p.category.slug,categoryName:p.category.name,description:p.description,functionText:p.functionText,
    useCases:p.useCases,variants,facts,gallery:p.gallery.map(m=>({src:m.assetPath,alt:m.alt,variantId:m.variantId})),
  }}/>;
}
export function CatalogBreadcrumb() {
  return <div className="crumb"><Link href="/">Home</Link> / <Link href="/products">Catalog</Link> / Product details</div>;
}
