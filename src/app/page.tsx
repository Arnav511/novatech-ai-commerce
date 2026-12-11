import Link from "next/link";
import { Home } from "@/features/store";
import { ProductCard } from "@/features/catalog/product-card";
import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";

export default async function Page() {
  const products = await catalog(database()).list({sort:"nameAsc"});
  return <Home><section className="featured" aria-labelledby="featured-title">
    <div className="section-line"><div><h2 id="featured-title">Featured Products</h2>
    <p>Synthetic demonstration catalog</p></div><Link href="/products">View all →</Link></div>
    <div className="product-rail">{products.slice(0,6).map(p=><ProductCard key={p.id} product={p}/>)}</div>
  </section></Home>;
}
