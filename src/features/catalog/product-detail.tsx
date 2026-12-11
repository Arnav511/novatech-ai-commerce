"use client";
import { useState } from "react";
import { ProductMedia } from "./product-media";

export type InspectionProduct = {
  name:string;category:string;categoryName:string;description:string;functionText:string;useCases:string[];
  gallery:{src:string;alt:string;variantId:string|null}[];
  variants:{id:string;sku:string;label:string;price:string;stock:number}[];
  facts:{label:string;value:string;variantId:string|null}[];
};
export function ProductDetail({product:p,initial}:{product:InspectionProduct;initial:string}) {
  const [sku,select]=useState(initial);
  function choose(value:string) {
    select(value);
    const url=new URL(window.location.href);
    url.searchParams.set("sku",value);
    window.history.replaceState(null,"",url);
  }
  const selected=p.variants.find(v=>v.sku===sku)??p.variants[0];
  const gallery=p.gallery.filter(m=>m.variantId===selected.id || !m.variantId)
    .sort((a,b)=>Number(!!b.variantId)-Number(!!a.variantId));
  return <div className="detail-grid">
    <div className="detail-gallery">{gallery.length ? gallery.map(m=>
      <ProductMedia key={m.src+":"+m.variantId+":"+m.alt} src={m.src} alt={m.alt} category={p.category}/>)
      : <ProductMedia category={p.category}/>}</div>
    <div className="detail-copy">
      <p className="detail-category">{p.categoryName} · Synthetic catalog</p>
      <h1>{p.name}</h1><p>{p.description}</p>
      <fieldset className="variant-picker"><legend>Variant</legend>{p.variants.map(v=>
        <label key={v.id}><input type="radio" name="selected-sku" value={v.sku} checked={selected.sku===v.sku}
          onChange={()=>choose(v.sku)}/>{v.label}</label>)}</fieldset>
      <div className="selected-terms" aria-live="polite"><strong>{selected.price}</strong>
        <span>{selected.stock?"In stock":"Sold out"}</span><small>SKU · {selected.sku}</small></div>
      <section><h2>Overview</h2><p>{p.functionText}</p><ul className="use-cases">{p.useCases.map(v=><li key={v}>{v}</li>)}</ul></section>
      <section><h2>Specifications</h2><dl>{p.facts.filter(f=>!f.variantId || f.variantId===selected.id).map(f=>
        <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl></section>
    </div>
  </div>;
}
