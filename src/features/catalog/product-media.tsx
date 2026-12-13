"use client";

import Image from "next/image";
import {useState} from "react";
import { Headphones, Keyboard, Mouse, Package } from "lucide-react";

const icons = { keyboards: Keyboard, mice: Mouse, headphones: Headphones };
export function ProductMedia({src,alt,category,shared=false}:{src?:string|null;alt?:string|null;category:string;shared?:boolean}) {
  const [failed,setFailed]=useState<string>();
  if (src && src!=="/products/placeholder.svg" && src!==failed) return <div className="product-media">
    <Image fill sizes="(max-width: 490px) 95vw, (max-width: 800px) 70vw, 42vw"
      src={src} alt={alt??""} onError={()=>setFailed(src)}/>
    {shared && <span className="shared-photo">Shared product image</span>}
  </div>;
  const Icon = icons[category as keyof typeof icons] ?? Package;
  return <div className={"product-media illustration "+category} role="img"
    aria-label={failed && src===failed?"Image unavailable. Category illustration.":alt || "Category illustration"}>
    <Icon aria-hidden="true" strokeWidth={1.15}/><span>Category illustration</span>
  </div>;
}
