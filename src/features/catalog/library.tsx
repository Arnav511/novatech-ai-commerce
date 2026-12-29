"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Heart, History, X } from "lucide-react";
import { saved, recent, useList, type Reference } from "@/features/catalog/guest-lists";
import { type Detail, useChoice, variantMedia } from "@/features/catalog/choices";
import { ProductMedia } from "@/features/catalog/product-media";
import { AddToCart, Feedback } from "@/features/cart/cart";
import { Overlay } from "@/features/overlay";

export function SaveProduct({id,sku}:Reference) {
  const active=useList(saved).some(r=>r.sku===sku && r.id===id);
  const label=(active?"Unsave ":"Save ")+sku;
  return <button type="button" className="heart" title={label} aria-label={label} aria-pressed={active}
    onClick={()=>active?saved.remove(sku):saved.add({id,sku})}><Heart size={18}/></button>;
}

export function SavedButton({open}:{open:()=>void}) {
  const count=useList(saved).length;
  return <button className="saved-button" aria-haspopup="dialog" aria-label={"Wishlist, "+count+" saved"} onClick={open}>
    <Heart/>{count>0 && <span key={count}>{count}</span>}</button>;
}

export function TrackView({id,sku}:Reference) {
  useEffect(()=>{recent.add({id,sku});},[id,sku]);
  return null;
}

function MiniProduct({item,source,close}:{item:Reference;source:typeof saved;close?:()=>void}) {
  const {data,failed,retry}=useChoice<Detail>("id="+item.id);
  const variant=data?.id===item.id ? data.variants.find(v=>v.sku===item.sku) : undefined;
  const wishlist=source===saved;
  return <li className="mini-product">
    {data && variant ? <>
      <ProductMedia {...variantMedia(data,variant)}/>
      <div><Link href={"/products/"+data.id+"?sku="+encodeURIComponent(item.sku)} onNavigate={close}>
        {data.name}</Link><small>{variant.label} · {item.sku}</small>
        <strong>{variant.price}</strong><small>{variant.stock?"In stock":"Sold out"}</small></div>
      {wishlist && <AddToCart compact stock={variant.stock} selection={{sku:item.sku,
        seenPrice:variant.seenPrice,seenVariantRevision:variant.seenVariantRevision}}/>}
    </> : <p>{item.sku} · {failed || data?"Option unavailable":"Loading…"}
      {failed && <button className="control" onClick={retry}>Retry</button>}</p>}
    <button className="icon-control" aria-label={"Remove "+item.sku+" from "+(wishlist?"wishlist":"history")}
      onClick={()=>source.remove(item.sku)}><X size={17}/></button>
  </li>;
}

export function Wishlist({close}:{close:()=>void}) {
  const items=useList(saved);
  const [limit,setLimit]=useState(6);
  return <Overlay title="Saved products" close={close} className="wishlist">
    <p>{saved.temporary()?"Storage unavailable. Saved for this visit only.":"Saved on this browser only."} · {items.length} saved</p>
    <Feedback/>
    {!items.length?<div className="saved-empty"><Heart size={44}/><h3>Your wishlist is empty</h3>
      <p>Use the heart to keep a colour or model here.</p>
      <Link className="control primary" href="/products" onNavigate={close}>Explore products</Link></div>:
      <ul>{items.slice(0,limit).map(item=><MiniProduct key={item.sku} item={item} source={saved} close={close}/>)}</ul>}
    {limit<items.length && <button className="control" onClick={()=>setLimit(limit+6)}>Show more</button>}
  </Overlay>;
}

export function RecentlyViewed({close}:{close?:()=>void}) {
  const items=useList(recent);
  if(!items.length) return null;
  return <section className="recent">
    <div className="section-line"><h2><History/>Recently Viewed</h2>
      <button onClick={recent.clear}>Clear history</button></div>
    <ul>{items.map(item=><MiniProduct key={item.sku} item={item} source={recent} close={close}/>)}</ul>
  </section>;
}
