import { Suspense } from "react";
import Link from "next/link";
import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import { parseDiscovery, purposeNames, queryParams, sortNames, type RawQuery } from "@/domain/discovery";
import { ProductCard } from "@/features/catalog/product-card";
import { ActiveFilters, categoryHref, Filters, HiddenFields } from "@/features/catalog/filters";
import { FilterPanel } from "@/features/catalog/filter-panel";

export default async function Products({searchParams}:{searchParams:Promise<RawQuery>}) {
  const params=queryParams(await searchParams);
  const repo=catalog(database());
  const categories=await repo.categories();
  let input;
  try { input=parseDiscovery(params,categories.map(c=>c.slug)); }
  catch(error) {return <main className="wrap discovery" id="content"><h1>Check your filters</h1>
    <p role="alert">{error instanceof Error?error.message:"Invalid filters."}</p>
    <ActiveFilters params={params}/><Link href="/products">Browse all products</Link></main>;}
  const category=categories.find(c=>c.slug===input.category);
  const title=input.q ? "Results for “"+input.q+"”" : category?.name || purposeNames[input.purpose] || "All Products";
  return <main className="wrap discovery" id="content">
    <div className="crumb"><Link href="/">Home</Link> / <Link href="/products">Catalog</Link>{category && " / "+category.name}</div>
    <div className="section-line"><div><h1>{title}</h1><p>Synthetic demonstration catalog</p></div></div>
    <div className="chip-row scopes" aria-label="Categories">
      {[{slug:"",name:"All products"},...categories.filter(c=>c.parentId)].map(c=><Link key={c.slug}
        className="chip" aria-current={c.slug===input.category?"page":undefined} href={categoryHref(params,c.slug)}>{c.name}</Link>)}
    </div>
    {Object.keys(input.facets).length>0 && <p className="muted">Changing category clears category-specific filters.</p>}
    <ActiveFilters params={params}/>
    <div className="browse-layout">
      <FilterPanel key={params.toString()}><Filters params={params}/></FilterPanel>
      <Suspense key={"results:"+params.toString()} fallback={<p role="status">Loading products…</p>}>
        <Results input={input} params={params}/>
      </Suspense>
    </div>
  </main>;
}

async function Results({input,params}:{input:ReturnType<typeof parseDiscovery>;params:URLSearchParams}) {
  const products=await catalog(database()).list(input);
  return <section className="result-set" aria-label="Matching products">
        <div className="result-toolbar"><strong aria-live="polite">{products.length} {products.length===1?"product":"products"}</strong>
          <form action="/products"><HiddenFields params={params} except={["sort"]}/>
            <label><span className="sr-only">Sort products</span><select name="sort" defaultValue={input.sort}>{Object.entries(sortNames)
              .filter(([k])=>k!=="relevance"||input.q).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
            <button className="control">Sort</button></form></div>
        {products.length ? <div className="product-grid">{products.map(p=><ProductCard key={p.id} product={p} params={params}/>)}</div>
        : <div className="empty glass"><h2>No matching products</h2><p>Try a different keyword or remove a filter.</p><Link href="/products">Browse all products →</Link></div>}
      </section>;
}
