import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { catalog } from "@/server/db/catalog";
import { formatPrice } from "@/domain/discovery";
import { ProductMedia } from "./product-media";

type Card = Awaited<ReturnType<ReturnType<typeof catalog>["list"]>>[number];
export function ProductCard({product:p,params}:{product:Card;params?:URLSearchParams}) {
  const query=new URLSearchParams(params);
  query.set("sku",p.sku);
  return <article className="glass product-card">
      <ProductMedia src={p.image} alt={p.alt} category={p.category}/>
      <div className="card-copy">
        <div className="card-meta"><span>{p.categoryName}</span><span className={p.stock?"available":""}>{p.stock?"In stock":"Sold out"}</span></div>
        <h3><Link scroll={false} href={`/products/${p.id}?${query}`}><span className="sr-only">Inspect </span>{p.name}</Link></h3><p>{p.summary || p.description}</p>
        <div className="card-price">{p.matchingSkus.length>1 && <small>From </small>}{formatPrice(p.pricePaise)} <ArrowUpRight aria-hidden="true" size={20}/></div>
      </div>
  </article>;
}
