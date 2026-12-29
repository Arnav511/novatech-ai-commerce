"use client";

import { Children, useState, useTransition } from "react";
import { useStore } from "@/features/store";
import { Layers, ArrowDownWideNarrow, Check } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useDepth } from "@/features/home/use-depth";

export function SortSelect({value,children}:{value:string;children:React.ReactNode}) {
  const router=useRouter();
  const params=useSearchParams();
  const [pending,start]=useTransition();
  return <label className="sort-select" aria-busy={pending}><ArrowDownWideNarrow aria-hidden size={17}/>
    <select aria-label="Sort products" name="sort" key={params.toString()} defaultValue={value} onChange={event=>{
      const next=new URLSearchParams(params.toString());
      next.set("sort",event.target.value);
      start(()=>router.push("/products?"+next,{scroll:false}));
    }}>{children}</select>
  </label>;
}

export function ProgressiveResults({children}:{children:React.ReactNode}) {
  const cards=Children.toArray(children);
  const [limit,setLimit]=useState(12);
  const grid=useDepth<HTMLDivElement>();
  return <>
    <div ref={grid} className="product-grid">{cards.slice(0,limit)}</div>
    {cards.length>12 && <div className="progress-count" aria-live="polite">Showing {Math.min(limit,cards.length)} of {cards.length}</div>}
    {limit<cards.length && <button className="control load-more" onClick={()=>{
      setLimit(limit+12);
      requestAnimationFrame(()=>grid.current?.children[limit]?.querySelector("a")?.focus());
    }}>Load more · {cards.length-limit} remaining</button>}
  </>;
}

export function CompareButton({sku,name,family}:{sku:string;name:string;family:string}) {
  const {compare,pair}=useStore();
  const selected=pair.left===sku || pair.right===sku;
  return <button className="control compare-button" aria-pressed={selected} aria-label={"Compare "+name} onClick={()=>compare(sku,family)}>
    {selected?<Check size={16}/>:<Layers size={16}/>}Compare
  </button>;
}
