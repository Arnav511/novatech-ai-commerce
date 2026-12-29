"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useStore } from "@/features/store";

function useSetting(key:string,systemQuery?:string) {
  const [enabled,set]=useState(false);
  const apply=useCallback((on:boolean)=>{
    document.documentElement.toggleAttribute("data-no-"+key,on);
    set(on);
  },[key]);
  useEffect(()=>{
    const media=systemQuery ? window.matchMedia(systemQuery) : null;
    let saved:string|null=null;
    const sync=()=>{
      try {saved=localStorage.getItem("novatech."+key);} catch { /* Session only */ }
      apply(saved===null ? !!media?.matches : saved==="1");
    };
    sync();
    media?.addEventListener("change",sync);
    return ()=>media?.removeEventListener("change",sync);
  },[apply,key,systemQuery]);
  return {enabled,toggle:()=>{
    apply(!enabled);
    try {localStorage.setItem("novatech."+key,enabled?"0":"1");} catch { /* Session only */ }
  }};
}

export function Brand() {
  return <Link href="/" className="brand"><i aria-hidden="true">N</i>NovaTech</Link>;
}

function subscribe(listener:()=>void) {
  const query=matchMedia("(max-width:760px)");
  query.addEventListener("change",listener);
  return ()=>query.removeEventListener("change",listener);
}

export function Footer() {
  const compact=useSyncExternalStore(subscribe,()=>matchMedia("(max-width:760px)").matches,()=>false);
  const {ask,compare,show,hidden,hide}=useStore();
  const motion=useSetting("motion","(prefers-reduced-motion: reduce)");
  const glow=useSetting("glow");
  const groups=[
    ["Explore",<><Link href="/products">All products</Link><Link href="/#purpose">Shop by purpose</Link></>],
    ["Your setup",<><button onClick={()=>show("wishlist")}>Saved products</button><button onClick={()=>compare()}>Compare products</button><Link href="/cart">Guest cart</Link>
      <button onClick={()=>show("guest")}>Guest information</button></>],
    ["Shopping guide",<><button onClick={()=>ask()}>Ask Nova</button><button onClick={()=>show("tour")}>Take a tour</button>
      <button onClick={()=>hide(!hidden)}>{hidden?"Show":"Hide"} Nova</button></>],
    ["Display",<>{([["Reduce motion",motion],["Reduce glow",glow]] as const).map(([label,setting])=>
      <button key={label} role="switch" aria-checked={setting.enabled} onClick={setting.toggle}>{label}<span/></button>)}</>],
  ] as const;
  return <footer className="store-footer wrap glass">
    <div><Brand/><p>Guest shopping · India · INR</p><p>Synthetic demonstration catalog</p></div>
    {groups.map(([label,links])=>compact?<details key={label} name="footer"><summary>{label}</summary><div>{links}</div></details>:<div key={label}><strong>{label}</strong>{links}</div>)}
  </footer>;
}
