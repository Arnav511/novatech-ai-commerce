import Image from "next/image";
import { Headphones, Keyboard, Mouse, Package } from "lucide-react";

const icons = { keyboards: Keyboard, mice: Mouse, headphones: Headphones };
export function ProductMedia({src,alt,category}:{src?:string|null;alt?:string|null;category:string}) {
  if (src && src!=="/products/placeholder.svg") return <div className="product-media">
    <Image fill sizes="(max-width: 700px) 90vw, 32vw" src={src} alt={alt??""}/>
  </div>;
  const Icon = icons[category as keyof typeof icons] ?? Package;
  return <div className={"product-media illustration "+category} role="img" aria-label={alt || "Category illustration"}>
    <Icon aria-hidden="true" strokeWidth={1.15}/><span>Category illustration</span>
  </div>;
}
