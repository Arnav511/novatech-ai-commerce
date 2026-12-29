import Link from "next/link";
import { ArrowRight, Layers } from "lucide-react";
import { Home } from "@/features/home/home";
import { SaveProduct } from "@/features/catalog/library";
import { AddToCart } from "@/features/cart/cart";
import { ProductMedia } from "@/features/catalog/product-media";
import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import { decimal } from "@/domain/cart";
import { formatPrice } from "@/domain/discovery";

export default async function Page() {
  const products=await catalog(database()).list({sort:"nameAsc"});
  const priority=["HP-CAMPUS","KB-MARGIN","MS-AIM","KB-FULL","HP-ARENA"];
  const rank=(sku:string)=>priority.includes(sku)?priority.indexOf(sku):priority.length;
  // S1–S2. Preserve a balanced fallback on smaller development catalogs.
  const featured=products.some(p=>p.sku===priority[0])
    ? products.sort((a,b)=>rank(a.sku)-rank(b.sku)).slice(0,5)
    : ["headphones","mice","keyboards"].flatMap(category=>products.filter(p=>p.category===category).slice(0,2)).slice(0,5);
  return <Home><section className="featured" aria-labelledby="featured-title">
    <div className="section-line"><h2 id="featured-title"><Layers/> Featured Products</h2>
      <Link href="/products">View all products <ArrowRight size={16}/></Link></div>
    <div className="product-rail">{featured.map(p=><article key={p.id}>
      <SaveProduct id={p.id} sku={p.sku}/>
      <ProductMedia src={p.image} alt={p.alt} category={p.category} identity={p}/>
      <div><h3><Link scroll={false} href={"/products/"+p.id+"?sku="+p.sku}><span className="sr-only">Inspect </span>{p.name}</Link></h3>
        <p>{p.from && "From "}{formatPrice(p.pricePaise)}</p>
        {p.stock===0 ? <small>Sold out</small> : p.matchingSkus.length===1 &&
          <AddToCart compact stock={p.stock} selection={{sku:p.sku,seenPrice:decimal(p.pricePaise),seenVariantRevision:String(p.revision)}}/>}
      </div>
    </article>)}</div>
    <p className="catalog-note">Synthetic demonstration catalog · Prices in INR</p>
  </section></Home>;
}
