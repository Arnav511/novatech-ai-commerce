import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { catalog } from "@/server/db/catalog";
import { formatPrice } from "@/domain/discovery";
import { ProductMedia } from "./product-media";
import { AddToCart } from "@/features/cart/cart";
import { decimal } from "@/domain/cart";
import type { Candidate } from "@/domain/assistant";

type Card = Awaited<ReturnType<ReturnType<typeof catalog>["list"]>>[number];
export function ProductCard({product:p,params,onInspect}:{product:Card|Candidate;params?:URLSearchParams;onInspect?:()=>void}) {
  const query=new URLSearchParams(params);
  query.set("sku",p.sku);
  const guide="facts" in p;
  const available=guide || p.stock>0;
  return <article className="glass product-card">
      <ProductMedia src={p.image} alt={p.alt} category={p.category}/>
      <div className="card-copy">
        <div className="card-meta"><span>{p.categoryName}</span><span className={available?"available":""}>{available?"In stock":"Sold out"}</span></div>
        <h3><Link onNavigate={onInspect} scroll={false} href={`/products/${p.id}?${query}`}><span className="sr-only">Inspect </span>{p.name}</Link></h3>
        {guide ? <><p>{p.sku} · {p.facts.join(" · ")}</p>{p.unmet.length>0 && <p>Preference unmet or unknown — {p.unmet.join(", ")}</p>}</> : <p>{p.summary || p.description}</p>}
        <div className="card-price">{!guide && p.matchingSkus.length>1 && <small>From </small>}{formatPrice(guide?BigInt(p.price.replace(".","")):p.pricePaise)} <ArrowUpRight aria-hidden="true" size={20}/></div>
        {guide ? null : p.matchingSkus.length===1 ? <AddToCart compact stock={p.stock}
          selection={{sku:p.sku,seenPrice:decimal(p.pricePaise),seenVariantRevision:String(p.revision)}}/>
          : <span className="choose-variant">Choose variant</span>}
      </div>
  </article>;
}
