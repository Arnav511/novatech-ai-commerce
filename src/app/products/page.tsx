import { decimal } from "@/domain/cart";
import { Suspense } from "react";
import Link from "next/link";
import { catalog } from "@/server/db/catalog";
import { database } from "@/server/db/connection";
import { browseHref, formatPrice, parseDiscovery, purposeNames, queryParams, sortNames, type RawQuery } from "@/domain/discovery";
import { CatalogSkeleton } from "@/features/catalog/skeleton";
import { ListingLoading } from "@/features/catalog/listing-loading";
import { ProgressiveResults, SortSelect } from "@/features/catalog/progressive";
import { SearchEntry } from "@/features/catalog/suggestions";
import { ProductCard } from "@/features/catalog/product-card";
import { ActiveFilters, categoryHref, Filters } from "@/features/catalog/filters";
import { FilterPanel } from "@/features/catalog/filter-panel";

// Q4. Stream the listing skeleton only for a listing. A segment-wide loading
// boundary also hides the complete /products/[id] gallery during first paint.
export default function Products({searchParams}:{searchParams:Promise<RawQuery>}) {
  return <Suspense fallback={<ListingLoading/>}><Listing searchParams={searchParams}/></Suspense>;
}

async function Listing({searchParams}:{searchParams:Promise<RawQuery>}) {
  const params=queryParams(await searchParams);
  const repo=catalog(database());
  const categories=await repo.categories();
  let input;
  try { input=parseDiscovery(params,categories.map(c=>c.slug)); }
  catch(error) {return <main className="wrap discovery" id="content"><h1>Check your filters</h1>
    <p role="alert">{error instanceof Error?error.message:"Invalid filters."}</p>
    <ActiveFilters params={params}/><SearchEntry dock/><Link href="/products">Browse all products</Link></main>;}
  const category=categories.find(c=>c.slug===input.category);
  const title=input.q ? "Results for “"+input.q+"”" : category?.name || purposeNames[input.purpose] || "All Products";
  return <main className="wrap discovery" id="content">
    <div className="crumb"><Link href="/">Home</Link> / <Link href="/products">Catalog</Link>{category && " / "+category.name}</div>
    <div className="section-line listing-head"><div><h1>{title}</h1><p>Synthetic demonstration catalog</p></div><SearchEntry dock/></div>
    <div className="chip-row scopes" aria-label="Categories">
      {[{slug:"",name:"All products"},...categories.filter(c=>c.parentId)].map(c=><Link key={c.slug}
        className="chip" aria-current={c.slug===input.category?"page":undefined} href={categoryHref(params,c.slug)}>{c.name}</Link>)}
    </div>
    {Object.keys(input.facets).length>0 && <p className="muted">Changing category clears category-specific filters.</p>}
    <ActiveFilters params={params}/>
    <div className="browse-layout">
      <FilterPanel count={[...params.keys()].filter(k=>!["sort","q","category"].includes(k)).length} key={params.toString()}><Filters params={params}/></FilterPanel>
      <Suspense key={"results:"+params.toString()} fallback={<CatalogSkeleton/>}>
        <Results input={input} params={params}/>
      </Suspense>
    </div>
  </main>;
}

async function Results({input,params}:{input:ReturnType<typeof parseDiscovery>;params:URLSearchParams}) {
  const repo=catalog(database());
  const products=await repo.list(input);
  const alternative=!products.length && input.maxPaise!==undefined
    ? (await repo.list({...input,maxPaise:undefined,sort:"priceAsc"}))[0] : undefined;
  const relaxed=new URLSearchParams(params);
  if(alternative) relaxed.set("maxPrice",decimal(alternative.pricePaise));
  return <section className="result-set" aria-label="Matching products">
        <div className="result-toolbar"><strong aria-live="polite">{products.length} {products.length===1?"product":"products"}</strong>
          <SortSelect value={input.sort}>{Object.entries(sortNames)
              .filter(([k])=>k!=="relevance"||input.q).map(([k,v])=><option key={k} value={k}>{v}</option>)}</SortSelect></div>
        {products.length ? <ProgressiveResults>{products.map((p,i)=><ProductCard eager={i<2} key={p.id} product={p} params={params}/>)}</ProgressiveResults>
        : <div className="empty glass prism"><h2>No matching products</h2><p>{input.q?"Try another keyword or remove a filter.":"Try a wider price range or remove a filter."}</p>
          {alternative && <p><Link href={browseHref(relaxed)}>Raise maximum to {formatPrice(alternative.pricePaise)} for {alternative.name}</Link></p>}<Link href="/products">Browse all products →</Link></div>}
      </section>;
}
