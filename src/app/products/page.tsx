import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import Link from "next/link";

export default async function Products({searchParams}: {
  searchParams: Promise<{ category?: string; purpose?: string; q?: string }>
}) {
  const { category, purpose, q } = await searchParams;
  const db = catalog(database());
  const names = await db.categories();
  const categoryName = names.find(c => c.slug === category)?.name;
  const query = typeof q === "string" ? q.trim().toLowerCase().slice(0,80) : "";
  const rows = await db.list({
    category: typeof category === "string" ? category.slice(0,80) : undefined,
    purpose: typeof purpose === "string" ? purpose.slice(0,60) : undefined,
  });
  const matches = rows.filter(p => p.name.toLowerCase().includes(query));
  return <main className="wrap results">
    <Link href="/">← Home</Link>
    <h1>{categoryName || purpose || "All Products"}</h1>
    <p>Synthetic demonstration catalog</p>
    {matches.map(p => <article key={p.id} className="glass">
      <strong>{p.name}</strong> · {p.sku} · ₹{String(p.pricePaise / 100n)}.{String(p.pricePaise % 100n).padStart(2,"0")}
      {!p.stock && " · Sold out"}
    </article>)}
    {!matches.length && <p>No matching products yet. <Link href="/products">Browse all products</Link></p>}
  </main>;
}
