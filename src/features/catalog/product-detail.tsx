"use client";

import { Gallery } from "@/features/catalog/gallery";
import Link from "next/link";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { ProductMedia } from "@/features/catalog/product-media";
import { type Detail } from "@/features/catalog/choices";
import { CompareButton } from "@/features/catalog/progressive";
import { AddToCart, useCart } from "@/features/cart/cart";
import { useStore } from "@/features/store";
import { SaveProduct, TrackView } from "@/features/catalog/library";
type Alternative={id:string;sku:string;name:string;price:string;stock:number;category:string;model:string;
  colour:string|null;image:string|null;alt:string|null};
export function ProductDetail({product:p,initial,alternatives}:{product:Detail;initial:string;alternatives:Alternative[]}) {
  const [sku,select]=useState(initial);
  const {busy}=useCart();
  const {ask,show}=useStore();
  function choose(value:string) {
    select(value);
    const url=new URL(window.location.href);
    url.searchParams.set("sku",value);
    window.history.replaceState(null,"",url);
  }
  const selected=p.variants.find(v=>v.sku===sku)??p.variants[0];
  return <div className="detail-grid">
    <TrackView id={p.id} sku={sku}/>
    <Gallery key={sku} product={p} variant={selected}/>
    <div className="detail-copy glass prism">
      <div className="section-line"><p className="detail-category">{p.categoryName} · Synthetic catalog</p>
        <div className="detail-actions"><SaveProduct id={p.id} sku={sku}/><CompareButton sku={sku} name={p.name} family={p.category}/></div></div>
      <h1>{p.name}</h1><p>{p.description}</p>
      <fieldset className="variant-picker" disabled={busy}><legend>Colour</legend>{p.variants.map(v=>
        <label key={v.id}><input type="radio" name="selected-sku" value={v.sku} checked={selected.sku===v.sku}
          onChange={()=>choose(v.sku)}/><i style={{backgroundColor:v.label}}/>{v.label}{v.stock===0 && <span className="sold-label">Sold out</span>}</label>)}</fieldset>
      <div className="selected-terms" aria-live="polite"><strong key={selected.sku}>{selected.price}</strong>
        <span className={selected.stock?"available":"sold"}>{selected.stock?selected.stock+" in stock":"Sold out"}</span><small>SKU · {selected.sku}</small></div>
      <AddToCart key={selected.sku} stock={selected.stock} selection={{
        sku:selected.sku,seenPrice:selected.seenPrice,seenVariantRevision:selected.seenVariantRevision,
      }}/>
      <div className="gallery-controls">
        <button className="control" onClick={()=>ask("Tell me about "+sku)}><Sparkles size={16}/>Ask Nova</button>
        <button className="control" onClick={()=>show("tour")}>Take a tour</button>
      </div>
    </div>
    <div className="specs">
      <section><h2>Overview</h2><p>{p.functionText}</p><ul className="use-cases">{p.useCases.map(v=><li key={v}>{v}</li>)}</ul></section>
      <section><h2>Specifications</h2><dl>{p.facts.filter(f=>!f.variantId || f.variantId===selected.id).map(f=>
        <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl></section>
      {!!alternatives.length && <section><h2>Similar products</h2><div className="alternatives">
        {alternatives.map(a=><div key={a.id} className="related prism">
          <ProductMedia category={a.category} src={a.image} alt={a.alt} identity={a} shared/>
          <Link href={"/products/"+a.id+"?sku="+encodeURIComponent(a.sku)}>{a.name}</Link>
          <strong>{a.price}</strong><small>{a.sku} · {a.stock?"In stock":"Sold out"}</small>
          <CompareButton sku={a.sku} name={a.name} family={a.category}/>
        </div>)}
      </div></section>}
    </div>
  </div>;
}
