"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, CircleUserRound, Layers, Menu, Search, Sparkles, X } from "lucide-react";
import { useStore } from "@/features/store";
import { Brand } from "@/features/display";
import { CategoryLinks, purposes } from "@/features/home/home";
import { SavedButton } from "@/features/catalog/library";
import { CartButton } from "@/features/cart/cart";
import { useDepth } from "@/features/home/use-depth";

type MenuName="shop"|"purpose";

function PurposeLinks() {
  const selected=useSearchParams().get("purpose");
  return <div className="menu-row scene-row">{purposes.map(([label,value,art,Icon])=>
    <Link className="menu-tile depth" key={value} aria-current={selected===value?"true":undefined} href={"/products?purpose="+encodeURIComponent(value)}>
      <Image src={"/novatech/purpose/scene-"+art+".webp"} width={244} height={145} alt=""/>
      <span><Icon size={18}/>{label}</span>
    </Link>)}</div>;
}

export function Header() {
  const {ask,show,compare}=useStore();
  const [open,setOpen]=useState<MenuName|null>(null);
  const header=useDepth();
  const [visited,visit]=useState(false);
  function reveal(name:MenuName) {
    visit(true);
    setOpen(name);
  }
  const params=useSearchParams();
  const category=usePathname()==="/products"?(params.get("category")??(params.size?undefined:"")):undefined;
  const timer=useRef(0);
  const pinned=useRef(false);
  function cancel() {window.clearTimeout(timer.current);}
  const close=useCallback(()=>{window.clearTimeout(timer.current);pinned.current=false;setOpen(null);},[]);
  useEffect(()=>{
    const scroll=()=>header.current?.classList.toggle("scrolled",scrollY>10);
    const outside=(event:Event)=>{if(!header.current?.contains(event.target as Node)) close();};
    scroll();
    window.addEventListener("scroll",scroll);
    window.addEventListener("popstate",close);
    window.addEventListener("blur",close);
    document.addEventListener("pointerdown",outside,true);
    document.addEventListener("focusin",outside);
    return ()=>{
      cancel();
      window.removeEventListener("scroll",scroll);
      window.removeEventListener("popstate",close);
      window.removeEventListener("blur",close);
      document.removeEventListener("pointerdown",outside,true);
      document.removeEventListener("focusin",outside);
    };
  },[header,close]);

  useEffect(()=>{
    if(!open) return;
    const dismiss=(event:KeyboardEvent)=>{
      if(event.key!=="Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      event.preventDefault();
      header.current?.querySelector<HTMLElement>('[aria-controls="'+open+'-menu"]')?.focus();
      close();
    };
    document.addEventListener("keydown",dismiss);
    return ()=>document.removeEventListener("keydown",dismiss);
  },[header,open,close]);

  function disclosure(name:MenuName,label:string) {
    const active=open===name;
    return <button className={name==="shop"?"shop":"navlink"} aria-label={label}
      aria-expanded={active} aria-controls={name+"-menu"}
      onPointerEnter={e=>{
        cancel();
        if(e.pointerType!=="mouse" || matchMedia("(max-width:880px)").matches || active ||
          document.querySelector("dialog[open],.entry [aria-expanded=true]")) return;
        timer.current=window.setTimeout(()=>{pinned.current=false;reveal(name);},open?70:135);
      }}
      onPointerLeave={cancel}
      onClick={()=>{
        cancel();
        if(active && pinned.current) close();
        else {pinned.current=true;reveal(name);}
      }}
      onKeyDown={e=>{
        if(e.key!=="ArrowDown" && e.key!=="ArrowUp") return;
        e.preventDefault();cancel();pinned.current=true;reveal(name);
        const last=e.key==="ArrowUp";
        requestAnimationFrame(()=>{
          const links=Array.from(header.current?.querySelectorAll<HTMLElement>("#"+name+"-menu .menu-tile")??[])
            .filter(item=>item.getClientRects().length);
          links.at(last?-1:0)?.focus();
        });
      }}>
      <span>{label} <ChevronDown size={15}/></span>
      {name==="shop" && (active?<X/>:<Menu/>)}
    </button>;
  }

  return <header ref={header} onPointerEnter={cancel} onPointerLeave={e=>{
    cancel();
    if(e.pointerType==="mouse" && !pinned.current) timer.current=window.setTimeout(close,220);
  }} onKeyDown={e=>{
    if(!open) return;
    if(e.key==="ArrowRight" || e.key==="ArrowLeft" || e.key==="Home" || e.key==="End"){
      const links=Array.from(header.current!.querySelectorAll<HTMLElement>("#"+open+"-menu .menu-tile")).filter(item=>item.getClientRects().length);
      const i=links.indexOf(e.target as HTMLElement);
      if(i>=0){e.preventDefault();links[e.key==="Home"?0:e.key==="End"?links.length-1:(i+links.length+(e.key==="ArrowRight"?1:-1))%links.length].focus();}
    }
  }}>
    <nav className="flex items-center" aria-label="Main" onClick={e=>{
      if(!(e.target as Element).closest("[aria-controls]")) close();
    }} onFocus={e=>{if(!(e.target as Element).closest(".mega,[aria-controls]")) close();}}>
      <Brand/><small>AI-First Electronics Store</small>
      {disclosure("shop","Shop")}
      <div id="shop-menu" className="mega prism" hidden={open!=="shop"} inert={open!=="shop"} onPointerEnter={cancel}>
        {visited && <><div className="menu-row"><CategoryLinks current={category} className="menu-tile depth"/></div>
        <div className="compact-nav">
          <strong><Link href="/#purpose">Shop by Purpose ↗</Link></strong><PurposeLinks/>
          <div><button className="compact-search" onClick={()=>show("search")}>Search products</button>
            <button onClick={()=>ask()}>AI Guide</button>
            <button onClick={()=>show("guest")}>Guest information</button></div>
        </div></>}
      </div>
      {disclosure("purpose","Shop by Purpose")}
      <div id="purpose-menu" className="mega prism" hidden={open!=="purpose"} inert={open!=="purpose"} onPointerEnter={cancel}>
        {visited && <PurposeLinks/>}
        <Link className="purpose-anchor" href="/#purpose">Explore purposes on the homepage →</Link>
      </div>
      <Link className="navlink" href="/products">All Products</Link>
      <button className="navlink guide-nav" aria-label="Open AI Guide" onClick={()=>ask()}><Sparkles size={17}/>AI Guide</button>
      <div className="actions flex">
        <button aria-label="Search products" onClick={()=>show("search")}><Search/></button>
        <SavedButton open={()=>show("wishlist")}/>
        <button aria-label="Compare products" onClick={()=>compare()}><Layers/></button>
        <CartButton/>
        <button className="guest" aria-label="Guest information" onClick={()=>show("guest")}><CircleUserRound size={34}/></button>
      </div>
    </nav>
  </header>;
}
