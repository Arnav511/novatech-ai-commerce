import { PriceRange } from "@/features/catalog/price-range";
import Link from "next/link";
import { browseHref, facetRules, labels, purposeNames } from "@/domain/discovery";

export function HiddenFields({params,except=[]}:{params:URLSearchParams;except?:string[]}) {
  return [...params].filter(([k])=>!except.includes(k)).map(([k,v],i)=><input key={i} type="hidden" name={k} value={v}/>);
}
export function categoryHref(params:URLSearchParams,slug:string) {
  const next=new URLSearchParams(params);
  for(const k of [...next.keys()]) if(k.startsWith("f.") || k==="category") next.delete(k);
  if(slug) next.set("category",slug);
  return browseHref(next);
}

export function Filters({params}:{params:URLSearchParams}) {
  const rules=facetRules(params.get("category")??"");
  return <form className="filter-form" action="/products">
    <HiddenFields params={params} except={["stock","purpose","minPrice","maxPrice",...[...params.keys()].filter(k=>k.startsWith("f."))]}/>
    <label>Shop by purpose<select name="purpose" defaultValue={params.get("purpose")??""}><option value="">All purposes</option>
      {Object.entries(purposeNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <PriceRange from={params.get("minPrice")??""} to={params.get("maxPrice")??""}/>
    <label>Availability<select name="stock" defaultValue={params.get("stock")??""}>
      <option value="">Any availability</option><option value="available">In stock</option><option value="sold-out">Sold out</option></select></label>
    {Object.entries(rules).map(([code,rule])=>{
      const name="f."+code;
      const choices=rule.kind==="boolean"?["true","false"]:rule.values;
      return <details className="facet" open key={code}><summary>{labels[code]??code}</summary>
        <fieldset><legend className="sr-only">{labels[code]??code}</legend>
        {choices ? <div className="choices">{choices.map(v=><label key={v}><input type="checkbox" name={name}
          value={v} defaultChecked={params.getAll(name).includes(v)}/>{v==="true"?"Yes":v==="false"?"No":v}</label>)}</div>
          : <input aria-label={labels[code]} name={name} type="number" min={rule.min??0} step="1" defaultValue={params.get(name)??""}/>}
      </fieldset></details>;
    })}
    <div className="filter-actions"><button className="control apply">Apply filters</button>
    <Link className="control" href={browseHref(new URLSearchParams([...params].filter(([key])=>["q","category","sort"].includes(key))))}>Reset filters</Link></div>
  </form>;
}
export function ActiveFilters({params}:{params:URLSearchParams}) {
  const entries=[...params].filter(([k])=>k!=="sort");
  if(!entries.length) return null;
  const scoped = new URLSearchParams();
  for(const k of ["category","purpose"]) if(params.get(k)) scoped.set(k,params.get(k)!);
  return <div className="chip-row applied" aria-label="Active filters">
    {entries.map(([key,v],i)=>{
      const next=new URLSearchParams(params);
      next.delete(key,v);
      if(key==="category") for(const k of [...next.keys()]) if(k.startsWith("f.")) next.delete(k);
      if(key==="q" && next.get("sort")==="relevance") next.delete("sort");
      const label=(labels[key.slice(2)]??({q:"Search",category:"Category",purpose:"Purpose",stock:"Availability",minPrice:"Min ₹",maxPrice:"Max ₹"}[key]??key))+" · "+v;
      return <Link key={i} className="chip" href={browseHref(next)} aria-label={"Remove "+label}>{label} ×</Link>;
    })}
    {entries.some(([k])=>!["category","purpose"].includes(k)) && <Link href={browseHref(scoped)}>Clear filters</Link>}
    <Link href="/products">Clear all</Link>
  </div>;
}
