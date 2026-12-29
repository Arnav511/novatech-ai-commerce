import { notFound } from "next/navigation";
import Link from "next/link";
import { z } from "zod";
import { database } from "@/server/db/connection";
import { catalog } from "@/server/db/catalog";
import { formatPrice, parseDiscovery, queryParams, type RawQuery } from "@/domain/discovery";
import { ProductDetail } from "./product-detail";
import { presentDetail } from "@/services/storefront";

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
  const product=presentDetail(p,allowed);
  const {variants}=product;
  if(!variants.length || (requested && !variants.some(v=>v.sku===requested))) return <section className="empty">
    <h2>Variant unavailable</h2><p>The selected variant no longer matches this view.</p>
    <a href={"/products/"+id}>View current variants →</a></section>;
  const alternatives=(await repo.list({category:p.category.slug,inStock:true}))
    .filter(item=>item.id!==id).slice(0,4)
    .map(({id,sku,name,stock,pricePaise,image,alt,category,model,colour})=>
      ({id,sku,name,stock,price:formatPrice(pricePaise),image,alt,category,model,colour}));
  return <ProductDetail key={id+query.toString()+(requested??"")} initial={requested??variants[0].sku} product={product} alternatives={alternatives}/>;
}
export function CatalogBreadcrumb() {
  return <div className="crumb"><Link href="/">Home</Link> / <Link href="/products">Catalog</Link> / Product details</div>;
}
