"use client";

import Image from "next/image";
import { useState } from "react";
import media from "@/features/catalog/media-map.json";

type Identity={sku:string;name:string;model?:string;colour?:string|null};
type Props={src?:string|null;alt?:string|null;category:string;identity?:Identity;shared?:boolean;eager?:boolean;presentation?:"thumb"|"stage"|"full"};

// C6. Never assume a different colour of the same model is a match.
export function ProductMedia({src,alt,category,identity,shared=false,eager=false,presentation}:Props) {
  const [failed,setFailed]=useState<string[]>([]);
  const art=identity && Object.hasOwn(media,identity.sku) ? media[identity.sku as keyof typeof media] : null;
  const matches=art && identity && art.model===identity.model && art.name===identity.name &&
    art.category===category && art.colour===identity.colour;
  const review=art?.src.startsWith("/concepts/");
  const exact=matches && (!review || process.env.NODE_ENV==="development") ? art.src : null;
  const approved=src && src!=="/products/placeholder.svg" ? src : null;
  const image=(shared && !review?[exact,approved]:[approved,exact]).find(url=>url && !failed.includes(url));
  const fallback=category==="keyboards"?"keyboard":category==="mice"?"mouse":"headphones";
  const label=!image?"Category illustration":image===exact ? (review?"Concept image":"") : shared?"Shared product image":"";
  const url=image || "/novatech/fallback/fallback-"+fallback+".svg";
  return <div className={"product-media "+category}>
    {!failed.includes(url) && <Image fill key={url} loading={eager?"eager":"lazy"} fetchPriority={eager?"high":"auto"} sizes={presentation==="thumb"?"118px":presentation==="stage"?"(max-width:760px) 93vw, 45vw":"(max-width: 760px) 48vw, 24vw"} unoptimized={presentation==="full" || url.startsWith("/concepts/")}
      src={url} alt={!image?"":image===exact?art!.name+" in "+art!.colour:alt??""}
      onError={()=>setFailed(list=>[...list,url])}/>}
    {(label || failed.includes(url)) && <span className="shared-photo">{failed.includes(url)?"Image unavailable":label}</span>}
  </div>;
}
